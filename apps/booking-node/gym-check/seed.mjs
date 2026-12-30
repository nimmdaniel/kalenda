import { createAppointmentType, createCalendar, setWeeklyAvailability } from '@ordinatio/scheduling';
import { GYM_CHECK_SLUG, GYM_CHECK_TIMEZONE } from './service.mjs';

const ORGANIZATION_ID = 'kalenda-gym-check';

export async function gymCheckContext(db, { seed = false } = {}) {
  const criteria = { organizationId: ORGANIZATION_ID, slug: GYM_CHECK_SLUG };
  if (seed) {
    await db.organization.upsert({
      where: { id: ORGANIZATION_ID }, update: {}, create: { id: ORGANIZATION_ID, name: 'Kalenda' },
    });
  }
  let calendar = await db.schedulingCalendar.findFirst({ where: criteria });
  let kind = await db.appointmentType.findFirst({ where: criteria });
  if (seed) {
    calendar ??= await createCalendar(db, {
      ...criteria, name: 'Gym-Check', type: 'STAFF', timezone: GYM_CHECK_TIMEZONE, slotGranularityMinutes: 30,
    });
    kind ??= await createAppointmentType(db, {
      ...criteria, name: 'Gym-Check', duration: 30, location: 'Vor Ort', calendarIds: [calendar.id],
      requiresApproval: true, allowReschedule: false,
    });
    await setWeeklyAvailability(db, calendar.id, [1, 2, 3, 4, 5].map((dayOfWeek) => ({
      dayOfWeek, startTime: '09:00', endTime: '17:00', minNotice: 0,
    })));
  }
  if (!calendar || !kind || !kind.requiresApproval) throw new Error('Gym-Check ist nicht initialisiert.');
  return { calendar, kind };
}
