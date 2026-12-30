import assert from 'node:assert/strict';
import { localToUTC } from '@ordinatio/scheduling';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';

import { googleGymCheck } from './calendar-mail.mjs';
import { gymCheckHandler } from './http.mjs';
import { gymCheckContext } from './seed.mjs';
import { gymCheckService, legacyCalendarBusy, productionGymCheckLock } from './service.mjs';

const connectionString = process.env.DATABASE_URL;
const url = new URL(connectionString);
assert.equal(url.hostname, '127.0.0.1', 'Nur eine lokale Testdatenbank verwenden.');
const schema = url.searchParams.get('schema') ?? 'public';
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString, max: 6 }, { schema }) });
const target = 'https://booking.example.test';
const calendarId = 'gym-test';
const guest = 'gym-test@example.com';
const events = new Map();
const sent = [];
const date = new Date();
date.setUTCDate(date.getUTCDate() + 2);
date.setUTCHours(12, 0, 0, 0);
while (date.getUTCDay() === 0 || date.getUTCDay() === 6) date.setUTCDate(date.getUTCDate() + 1);
const day = date.toISOString().slice(0, 10);
const start = localToUTC(day, '09:30', 'Europe/Vienna');
const end = localToUTC(day, '10:00', 'Europe/Vienna');
const blocked = [{ start, end }];
const calendarDelivery = googleGymCheck({
  calendarId, sender: 'sender@example.com', owner: 'owner@example.com', origin: target,
  getAccessToken: async () => 'fixture',
  async request(url, init) {
    assert.equal(init.headers.authorization, 'Bearer fixture');
    const incoming = init.body ? JSON.parse(init.body) : null;
    if (url.endsWith('/freeBusy')) return Response.json({ calendars: { [calendarId]: { busy: blocked } } });
    if (url.includes('/events?') && init.method === 'POST') {
      events.set(incoming.id, incoming);
      return Response.json(incoming);
    }
    if (init.method === 'DELETE') {
      events.delete(new URL(url).pathname.split('/').at(-1));
      return new Response(null, { status: 204 });
    }
    assert.ok(url.endsWith('/messages/send'));
    sent.push(Buffer.from(incoming.raw, 'base64url').toString('utf8'));
    return Response.json({ id: 'fixture-mail' });
  },
});
let server;
try {
  await db.$executeRaw`CREATE TABLE public.booking (status text, start timestamptz, "end" timestamptz)`;
  const context = await gymCheckContext(db, { seed: true });
  const service = gymCheckService({ db, ...context, delivery: calendarDelivery,
    withLock: productionGymCheckLock(db), legacyBusy: legacyCalendarBusy,
  });
  server = createServer(gymCheckHandler(service, target, "fixture-owner"));
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const origin = 'http://127.0.0.1:' + server.address().port;
  const availability = '/api/booking/availability?slug=gym-check&start_date=' + day + '&end_date=' + day;
  const path = '/api/public/event-types/gym-check/bookings';
  const slots = await (await fetch(origin + availability)).json();
  assert.equal(slots.length, 15);
  assert.ok(!slots.some((slot) => +new Date(slot.start) === +start));
  function submit(slot) {
    return fetch(origin + path, { method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ start: slot, tz: 'Europe/Vienna', guest_email: guest, guest_name: 'Testgast', privacy_accepted: true }) });
  }
  assert.equal((await submit(start)).status, 409);
  const disputed = slots[1];
  let signalLock;
  const legacyLock = new Promise((resolve) => { signalLock = resolve; });
  let releaseLegacy;
  const release = new Promise((resolve) => { releaseLegacy = resolve; });
  const legacyWrites = db.$transaction(async (transaction) => {
    await transaction.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(30224940694135905::bigint)`;
    signalLock();
    await release;
    await transaction.$executeRaw`
      INSERT INTO public.booking VALUES ('confirmed', ${new Date(disputed.start)}, ${new Date(disputed.end)})
    `;
  });
  await legacyLock;
  const rival = submit(disputed.start);
  releaseLegacy();
  await legacyWrites;
  assert.equal((await rival).status, 409, 'FastAPI-Termin muss gegen Node-Buchungen gesperrt sein.');
  await db.$executeRaw`DELETE FROM public.booking`;

  const responses = await Promise.all([submit(slots[0].start), submit(slots[0].start)]);
  assert.deepEqual(responses.map((response) => response.status).sort(), [201, 409]);
  const booking = await responses.find((response) => response.status === 201).json();
  assert.equal(booking.status, 'confirmed');
  assert.equal(booking.confirmation_email_sent, true);
  const admin = origin + '/api/admin/gym-check/bookings';
  assert.equal((await fetch(admin)).status, 401);
  assert.equal((await fetch(admin, { headers: { authorization: 'Bearer invalid' } })).status, 401);
  const list = await (await fetch(admin, { headers: { authorization: 'Bearer fixture-owner' } })).json();
  assert.ok(list.items.some((item) => item.id === booking.id));
  assert.equal(events.size, 1);
  assert.equal(sent.length, 2);
  assert.ok(sent.some((mail) => mail.includes('To: ' + guest)));
  assert.ok(sent.every((mail) => mail.includes('filename="gym-check.ics"')));
  const manage = '/api/public/bookings/' + booking.public_token;
  assert.equal((await fetch(origin + manage)).status, 200);
  const invite = await (await fetch(origin + manage + '/ics')).text();
  assert.ok(invite.includes('URL:' + target + '/t/' + booking.public_token));
  assert.equal((await fetch(origin + '/api/public/bookings/legacy-token')).status, 404);
  const cancellation = await fetch(origin + '/api/booking/bookings/' + booking.cancel_token + '/cancel', { method: 'POST' });
  assert.equal(cancellation.status, 200);
  assert.equal((await cancellation.json()).status, 'cancelled');
  assert.equal(events.size, 0);
  assert.equal((await (await fetch(origin + availability)).json()).length, 15);
  assert.equal((await fetch(origin + manage + '/ics')).status, 404);
  console.log('Ordinatio Gym-Check: Google-Konflikt, 201/409, Kalendereintrag, Gast- und Inhabermail, ICS und Storno bestanden.');
} finally {
  if (server) {
    server.close();
    await once(server, 'close');
  }
  await db.$disconnect();
}
