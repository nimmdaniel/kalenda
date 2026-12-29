import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';

import { googleAccessToken } from '../google-delivery.mjs';
import { googleGymCheck } from '../gym-check/calendar-mail.mjs';
import { gymCheckHandler } from '../gym-check/http.mjs';
import { gymCheckContext } from '../gym-check/seed.mjs';
import { gymCheckService, legacyCalendarBusy, productionGymCheckLock } from '../gym-check/service.mjs';

let runtime;

function setup() {
  const {
    KALENDA_NODE_DATABASE_URL: connectionString, KALENDA_NODE_TEST_RECIPIENT: testRecipient,
    KALENDA_NODE_PUBLIC_ORIGIN: origin, KALENDA_NODE_SENDER: sender, KALENDA_NODE_OWNER: owner,
    KALENDA_GOOGLE_CLIENT_ID: clientId, KALENDA_GOOGLE_CLIENT_SECRET: clientSecret,
    KALENDA_GOOGLE_REFRESH_TOKEN: refreshToken, GCAL_CALENDAR_ID: calendarId = 'primary',
  } = process.env;
  const url = new URL(connectionString);
  const schema = url.searchParams.get('schema') ?? 'public';
  const testing = url.pathname === '/kalenda_ordinatio_preview' && schema === 'public' && Boolean(testRecipient);
  const production = url.pathname !== '/kalenda_ordinatio_preview' && schema === 'ordinatio' && !testRecipient;
  if ((!testing && !production) || !clientId || !clientSecret || !refreshToken || new URL(origin).protocol !== 'https:') {
    throw new Error('Node-Gym-Check ist nicht konfiguriert.');
  }
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString, max: 5 }, { schema }) });
  const delivery = googleGymCheck({
    calendarId, sender, owner, origin, testRecipient,
    getAccessToken: googleAccessToken({ clientId, clientSecret, refreshToken }),
  });
  return { db, origin, delivery, legacyBusy: testing ? async () => [] : legacyCalendarBusy };
}

export default async function handler(req, res) {
  try {
    runtime ??= setup();
    const context = await gymCheckContext(runtime.db);
    const service = gymCheckService({ ...context, ...runtime, withLock: productionGymCheckLock(runtime.db) });
    await gymCheckHandler(service, runtime.origin, process.env.ADMIN_TOKEN)(req, res);
  } catch (error) {
    console.error('Node Gym-Check unavailable:', error.code ?? error.name);
    res.writeHead(503, { 'content-type': 'application/json', 'cache-control': 'no-store' });
    res.end(JSON.stringify({ detail: 'Gym-Check ist gerade nicht verfügbar.' }));
  }
}
