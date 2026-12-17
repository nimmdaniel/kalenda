import { createServer } from 'node:http';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { createCalendar, createAppointmentType, setWeeklyAvailability } from '@ordinatio/scheduling';
import { googleAccessToken, googleDelivery } from './google-delivery.mjs';
import { previewHandler } from './preview-handler.mjs';

const {
  DATABASE_URL, KALENDA_UI_ORIGIN, PORT = '4189', KALENDA_PREVIEW_CALENDAR_ID,
  KALENDA_PREVIEW_TEST_RECIPIENT, KALENDA_GOOGLE_CLIENT_ID, KALENDA_GOOGLE_CLIENT_SECRET,
  KALENDA_GOOGLE_REFRESH_TOKEN,
} = process.env;
if (!DATABASE_URL || new URL(DATABASE_URL).pathname !== '/kalenda_ordinatio_preview') {
  throw new Error('DATABASE_URL muss auf kalenda_ordinatio_preview zeigen.');
}
const uiOrigin = new URL(KALENDA_UI_ORIGIN);
if (uiOrigin.protocol !== 'http:' || uiOrigin.hostname !== '127.0.0.1') {
  throw new Error('Die Preview erwartet einen lokalen Kalenda-Webbuild auf 127.0.0.1.');
}

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: DATABASE_URL }) });
try {
  const googleSettings = [
    KALENDA_PREVIEW_CALENDAR_ID, KALENDA_PREVIEW_TEST_RECIPIENT, KALENDA_GOOGLE_CLIENT_ID,
    KALENDA_GOOGLE_CLIENT_SECRET, KALENDA_GOOGLE_REFRESH_TOKEN,
  ];
  if (googleSettings.some(Boolean) && !googleSettings.every(Boolean)) {
    throw new Error('Google-OAuth, separater Kalender und Testadresse müssen zusammen gesetzt sein.');
  }
  const delivery = googleSettings.every(Boolean) ? googleDelivery({
    db, calendarId: KALENDA_PREVIEW_CALENDAR_ID, testRecipient: KALENDA_PREVIEW_TEST_RECIPIENT,
    getAccessToken: googleAccessToken({
      clientId: KALENDA_GOOGLE_CLIENT_ID, clientSecret: KALENDA_GOOGLE_CLIENT_SECRET,
      refreshToken: KALENDA_GOOGLE_REFRESH_TOKEN,
    }),
  }) : undefined;

  const timezone = 'Europe/Vienna';
  const date = new Date();
  date.setUTCHours(12, 0, 0, 0);
  date.setUTCDate(date.getUTCDate() + 3);
  const organizationId = 'kalenda-ordinatio-preview';
  await db.organization.upsert({
    where: { id: organizationId }, update: {}, create: { id: organizationId, name: 'Kalenda Preview' },
  });
  const calendar = await db.schedulingCalendar.findFirst({ where: { organizationId, slug: 'coaching' } })
    ?? await createCalendar(db, { organizationId, name: 'Coaching', slug: 'coaching', type: 'STAFF', timezone });
  const kind = await db.appointmentType.findFirst({ where: { organizationId, slug: 'erstgespraech' } })
    ?? await createAppointmentType(db, { organizationId, name: 'Erstgespräch', slug: 'erstgespraech', duration: 30, calendarIds: [calendar.id] });
  await setWeeklyAvailability(db, calendar.id, [{ dayOfWeek: date.getUTCDay(), startTime: '09:00', endTime: '12:00', minNotice: 0 }]);
  const options = { calendarId: calendar.id, date, duration: kind.duration, timezone };
  const server = createServer(previewHandler({ db, calendar, kind, options, uiOrigin: uiOrigin.origin, delivery }));
  server.listen(Number(PORT), '127.0.0.1', () => {
    console.log('Kalenda Preview · http://127.0.0.1:' + server.address().port + '/b/' + kind.slug);
  });
  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.once(signal, () => server.close(async () => { await db.$disconnect(); }));
  }
} catch (error) {
  await db.$disconnect();
  throw error;
}
