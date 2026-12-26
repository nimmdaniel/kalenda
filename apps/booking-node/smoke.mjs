import assert from 'node:assert/strict';
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { createCalendar, createAppointmentType, setWeeklyAvailability, getAvailableSlots, bookAppointment, rescheduleAppointment, cancelAppointment } from '@ordinatio/scheduling';

import { createBearerStaffResolver, createNodeListener, createSchedulingApi } from '@ordinatio/scheduling/api';

async function verifyHttp(db, organizationId, options) {
  const credential = randomBytes(32).toString('hex');
  const server = createServer();
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  try {
    const origin = 'http://127.0.0.1:' + server.address().port;
    const api = createSchedulingApi({
      host: {
        publicDb: async () => db,
        appUrl: () => origin,
        secureCookies: () => false,
        staff: createBearerStaffResolver({
          db: () => db,
          authenticate: async (token) => {
            const candidate = Buffer.from(token);
            const expected = Buffer.from(credential);
            if (candidate.length !== expected.length || !timingSafeEqual(candidate, expected)) return null;
            return { userId: 'owner', organizationId, role: 'OWNER' };
          },
        }),
      },
    });
    server.on('request', createNodeListener(api, { publicUrl: origin }));

    const request = async (path, status, init) => {
      const response = await fetch(origin + '/api/scheduling' + path, init);
      const body = await response.text();
      assert.equal(response.status, status, path + ': ' + body);
      return body && JSON.parse(body);
    };
    const { calendarId, typeId, date, timezone } = options;
    const query = new URLSearchParams({ calendarId, typeId, date: date.toISOString().slice(0, 10), timezone });
    const availability = await request('/availability?' + query, 200);
    assert.ok(availability.slots.length > 0);
    const startTime = availability.slots[0].start;
    assert.ok(startTime);
    const bookingRequest = {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ calendarId, typeId, startTime, timezone, clientName: 'HTTP Guest', clientEmail: 'http-guest@example.com' }),
    };
    await request('/appointments', 201, bookingRequest);
    await request('/appointments', 409, bookingRequest);

    await request('/appointments', 401);
    await request('/appointments', 401, { headers: { authorization: 'Bearer invalid' } });
    const list = await request('/appointments', 200, { headers: { authorization: 'Bearer ' + credential } });
    assert.ok(list.appointments.some((appointment) => appointment.clientEmail === 'http-guest@example.com'));
    console.log(JSON.stringify({ overHttp: { availability: 200, booking: 201, conflict: 409, unauthorizedStaff: 401, authorizedStaff: 200 } }));
  } finally {
    server.close();
    await once(server, 'close');
  }
}

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });
try {
  const timezone = 'Europe/Vienna';
  const date = new Date();
  date.setUTCHours(12, 0, 0, 0);
  date.setUTCDate(date.getUTCDate() + 3);
  const organization = await db.organization.create({ data: { name: 'Kalenda Testbetrieb' } });
  const calendar = await createCalendar(db, { organizationId: organization.id, name: 'Coaching', slug: 'coaching', type: 'STAFF', timezone });
  const kind = await createAppointmentType(db, { organizationId: organization.id, name: 'Erstgespräch', slug: 'erstgespraech', duration: 30, calendarIds: [calendar.id] });
  await setWeeklyAvailability(db, calendar.id, [{ dayOfWeek: date.getUTCDay(), startTime: '09:00', endTime: '12:00', minNotice: 0 }]);
  const options = { calendarId: calendar.id, date, duration: kind.duration, timezone };
  const { slots } = await getAvailableSlots(db, options);
  assert.ok(slots.length > 0);
  const slot = slots[0];
  const book = (guest) => bookAppointment(db, { calendarId: calendar.id, typeId: kind.id, startTime: slot.start, timezone, clientName: guest, clientEmail: guest + '@example.com' });
  const outcomes = await Promise.allSettled([book('guest-one'), book('guest-two')]);
  const accepted = outcomes.filter((outcome) => outcome.status === 'fulfilled');
  const rejected = outcomes.filter((outcome) => outcome.status === 'rejected');
  assert.equal(accepted.length, 1, JSON.stringify(outcomes));
  assert.equal(rejected[0].reason.code, 'SCHED_301');
  const remaining = await getAvailableSlots(db, options);
  assert.ok(!remaining.slots.some(({ start }) => start.getTime() === slot.start.getTime()));
  const appointment = accepted[0].value;
  const nextSlot = remaining.slots.find(({ start }) => start >= appointment.endTime);
  assert.ok(nextSlot);
  const moved = await rescheduleAppointment(db, { appointmentId: appointment.id, newStartTime: nextSlot.start });
  assert.equal(moved.startTime.toISOString(), nextSlot.start.toISOString());
  const afterMove = (await getAvailableSlots(db, options)).slots;
  assert.ok(afterMove.some(({ start }) => start.getTime() === slot.start.getTime()));
  assert.ok(!afterMove.some(({ start }) => start.getTime() === nextSlot.start.getTime()));

  const cancelled = await cancelAppointment(db, { appointmentId: moved.id, cancelledBy: 'client' });
  assert.equal(cancelled.status, 'CANCELLED');
  const afterCancellation = (await getAvailableSlots(db, options)).slots;
  assert.ok(afterCancellation.some(({ start }) => start.getTime() === nextSlot.start.getTime()));

  console.log(JSON.stringify({
    timezone,
    slotsBeforeBooking: slots.length,
    accepted: appointment.status,
    concurrentRejection: rejected[0].reason.code,
    bookedSlotRemoved: true,
    rescheduled: true,
    cancelled: true,
  }));
  await verifyHttp(db, organization.id, { ...options, typeId: kind.id });
  if (process.env.KALENDA_UI_ORIGIN) {
    const { verifyGoogleDelivery } = await import('./google-delivery-smoke.mjs');
    await verifyGoogleDelivery(db, calendar, kind, options, process.env.KALENDA_UI_ORIGIN);
  }
} finally {
  await db.$disconnect();
}
