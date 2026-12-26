import { randomBytes } from 'node:crypto';
import { bookAppointment, cancelAppointment, getAvailableSlots, localToUTC } from '@ordinatio/scheduling';

export const GYM_CHECK_SLUG = 'gym-check';
export const GYM_CHECK_TIMEZONE = 'Europe/Vienna';
export const GYM_CHECK_LOCK = 30224940694135905n; // int.from_bytes(b"kalenda", "big") in FastAPI
const DAY = 86_400_000;

export class GymCheckError extends Error {
  constructor(status, detail) {
    super(detail);
    this.status = status;
  }
}

function dayKey(date) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: GYM_CHECK_TIMEZONE, year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
}

function asDate(key) {
  const date = new Date(key + 'T12:00:00Z');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(key) || !Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== key) {
    throw new GymCheckError(422, 'Ungültiges Datum.');
  }
  return date;
}

function intersect(slot, intervals) {
  return intervals.some((busy) => slot.start < busy.end && busy.start < slot.end);
}

export function productionGymCheckLock(db) {
  return (work) => db.$transaction(async (transaction) => {
    await transaction.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(${GYM_CHECK_LOCK})`;
    return work(transaction);
  }, { maxWait: 8000, timeout: 24000 });
}

export async function legacyCalendarBusy(db, start, end) {
  return db.$queryRaw`
    SELECT start, "end" FROM public.booking
    WHERE status = 'confirmed' AND start < ${end} AND "end" > ${start}
  `;
}

export function gymCheckService({ db, calendar, kind, delivery, withLock, legacyBusy }) {
  const options = { calendarId: calendar.id, duration: kind.duration, timezone: GYM_CHECK_TIMEZONE };
  const lookup = (manageToken) => db.appointment.findFirst({
    where: { manageToken, calendarId: calendar.id, typeId: kind.id },
  });

  async function availability(from, through) {
    const first = asDate(from);
    const last = asDate(through);
    const days = Math.round((last - first) / DAY);
    if (days < 0 || days > 62) throw new GymCheckError(422, 'Ungültiger Buchungszeitraum.');
    const rangeStart = localToUTC(from, '00:00', GYM_CHECK_TIMEZONE);
    const nextDay = new Date(last.getTime() + DAY).toISOString().slice(0, 10);
    const rangeEnd = localToUTC(nextDay, '00:00', GYM_CHECK_TIMEZONE);
    const [rules, appointments, google, legacy] = await Promise.all([
      db.availabilityRule.findMany({ where: { calendarId: calendar.id } }),
      db.appointment.findMany({
        where: { calendarId: calendar.id, status: { in: ['PENDING', 'CONFIRMED'] },
          startTime: { lt: rangeEnd }, endTime: { gt: rangeStart } },
      }),
      delivery.busy(rangeStart, rangeEnd),
      legacyBusy(db, rangeStart, rangeEnd),
    ]);
    // Feed the pinned Ordinatio engine a range snapshot to avoid three database reads per day.
    const snapshot = {
      schedulingCalendar: { findUnique: async () => calendar },
      availabilityRule: { findMany: async () => rules },
      appointment: { findMany: async ({ where }) => appointments.filter((row) =>
        row.startTime < where.startTime.lt && row.endTime > where.endTime.gt) },
    };
    const conflicts = [...google, ...legacy];
    const slots = [];
    for (let offset = 0; offset <= days; offset++) {
      const date = new Date(first.getTime() + offset * DAY);
      const localDate = date.toISOString().slice(0, 10);
      if (localDate < dayKey(new Date())) continue;
      const result = await getAvailableSlots(snapshot, { ...options, date, localDate });
      slots.push(...result.slots.filter((slot) => !intersect(slot, conflicts)).map(({ start, end }) => ({ start, end })));
    }
    return slots;
  }

  async function book(input) {
    const name = typeof input?.guest_name === "string" ? input.guest_name.trim() : "";
    const email = typeof input?.guest_email === "string" ? input.guest_email.trim() : "";
    const start = new Date(input?.start);
    if (!name || name.length > 120 || !email || email.length > 254 || !/^[^<>\s@]+@[^<>\s@]+\.[^<>\s@]+$/.test(email)
        || !Number.isFinite(start.getTime()) || input.privacy_accepted !== true || input.website) {
      throw new GymCheckError(422, 'Bitte prüfe deine Buchungsangaben.');
    }
    const tz = input.tz ?? GYM_CHECK_TIMEZONE;
    try {
      new Intl.DateTimeFormat('de-AT', { timeZone: tz });
    } catch {
      throw new GymCheckError(422, 'Ungültige Zeitzone.');
    }
    const now = new Date();
    if (start < now || start.getTime() - now.getTime() > 63 * DAY) {
      throw new GymCheckError(409, 'Termin nicht verfügbar.');
    }

    const appointment = await withLock(async (transaction) => {
      const end = new Date(start.getTime() + kind.duration * 60_000);
      const google = await delivery.busy(start, end);
      const legacy = await legacyBusy(transaction, start, end);
      if (intersect({ start, end }, [...google, ...legacy])) throw new GymCheckError(409, 'Termin bereits vergeben.');
      const booked = await bookAppointment(db, {
        calendarId: calendar.id, typeId: kind.id, startTime: start,
        timezone: tz, clientName: name, clientEmail: email,
        notes: typeof input.guest_note === 'string' ? input.guest_note.slice(0, 1000) : undefined,
      });
      const pending = await db.appointment.update({
        where: { id: booked.id },
        data: { manageToken: 'ord_' + randomBytes(24).toString('base64url'), confirmationSent: false },
      });
      try {
        const googleEventId = await delivery.create(pending);
        return await db.appointment.update({
          where: { id: pending.id }, data: { googleEventId, status: 'CONFIRMED' },
        });
      } catch {
        // Google may have accepted the insert before timing out. Release only after deleting that event.
        try {
          await delivery.remove(pending);
          await cancelAppointment(db, { appointmentId: pending.id, cancelledBy: 'staff' });
        } catch {
          console.error('Gym-Check needs calendar reconciliation', pending.id);
        }
        throw new GymCheckError(503, 'Der Termin konnte aktuell nicht bestätigt werden.');
      }
    });
    const result = await delivery.notify(appointment);
    const saved = await db.appointment.update({
      where: { id: appointment.id }, data: { confirmationSent: result.guestSent },
    });
    return { appointment: saved, mailSent: result.guestSent };
  }

  async function cancel(token) {
    const { appointment, mail } = await withLock(async () => {
      const saved = await lookup(token);
      if (!saved) throw new GymCheckError(404, 'Buchung nicht gefunden.');
      if (saved.status === 'CANCELLED') return { appointment: saved, mail: false };
      await delivery.remove(saved);
      await cancelAppointment(db, { appointmentId: saved.id, cancelledBy: 'client' });
      return { appointment: await lookup(token), mail: true };
    });
    if (mail) await delivery.notify(appointment, { cancelled: true });
    return appointment;
  }

  function ownerBookings() {
    return db.appointment.findMany({
      where: { calendarId: calendar.id, typeId: kind.id, startTime: { gte: new Date() },
        status: { in: ['PENDING', 'CONFIRMED'] } },
      orderBy: { startTime: 'asc' }, take: 100,
    });
  }

  return { availability, book, lookup, cancel, ownerBookings };
}
