import { createCalendar, createAppointmentType, setWeeklyAvailability } from '@ordinatio/scheduling';

export async function previewContext(db, { seed = false } = {}) {
  const timezone = 'Europe/Vienna';
  const date = new Date();
  date.setUTCHours(12, 0, 0, 0);
  date.setUTCDate(date.getUTCDate() + 3);
  const organizationId = 'kalenda-ordinatio-preview';
  if (seed) {
    await db.organization.upsert({
      where: { id: organizationId }, update: {}, create: { id: organizationId, name: 'Kalenda Preview' },
    });
  }
  let calendar = await db.schedulingCalendar.findFirst({ where: { organizationId, slug: 'coaching' } });
  let kind = await db.appointmentType.findFirst({ where: { organizationId, slug: 'erstgespraech' } });
  if (seed) {
    calendar ??= await createCalendar(db, { organizationId, name: 'Coaching', slug: 'coaching', type: 'STAFF', timezone });
    kind ??= await createAppointmentType(db, { organizationId, name: 'Erstgespräch', slug: 'erstgespraech', duration: 30, calendarIds: [calendar.id] });
    await setWeeklyAvailability(db, calendar.id, Array.from({ length: 7 }, (_, dayOfWeek) => ({
      dayOfWeek, startTime: '09:00', endTime: '12:00', minNotice: 0,
    })));
  }
  if (!calendar || !kind) throw new Error('Kalenda-Preview: Erstgespräch fehlt.');
  return { calendar, kind, options: { calendarId: calendar.id, date, duration: kind.duration, timezone } };
}
