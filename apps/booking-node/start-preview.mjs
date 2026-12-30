import { createServer } from 'node:http';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { previewContext } from './preview-context.mjs';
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

  const context = await previewContext(db, { seed: true });
  const server = createServer(previewHandler({ ...context, db, uiOrigin: uiOrigin.origin, delivery }));
  server.listen(Number(PORT), '127.0.0.1', () => {
    console.log('Kalenda Preview · http://127.0.0.1:' + server.address().port + '/b/' + context.kind.slug);
  });
  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.once(signal, () => server.close(async () => { await db.$disconnect(); }));
  }
} catch (error) {
  await db.$disconnect();
  throw error;
}
