import { createHash } from 'node:crypto';

const calendarApi = 'https://www.googleapis.com/calendar/v3';
const gmailApi = 'https://gmail.googleapis.com/gmail/v1';

export function googleDelivery({ db, calendarId, testRecipient, getAccessToken, request = fetch }) {
  if (!calendarId || calendarId === 'primary') throw new Error('Ein separater Testkalender ist erforderlich.');
  if (!/^[\w.+-]+@[\w.-]+\.[a-z]{2,}$/i.test(testRecipient ?? '')) {
    throw new Error('Eine feste Testadresse ist erforderlich.');
  }
  const events = calendarApi + '/calendars/' + encodeURIComponent(calendarId) + '/events';

  async function call(url, method, payload) {
    return request(url, {
      method,
      signal: AbortSignal.timeout(10000),
      headers: { authorization: 'Bearer ' + await getAccessToken(), 'content-type': 'application/json' },
      body: payload && JSON.stringify(payload),
    });
  }

  return {
    async busy(start, end) {
      const response = await call(calendarApi + '/freeBusy', 'POST', {
        timeMin: start, timeMax: end, items: [{ id: calendarId }],
      });
      if (!response.ok) throw new Error('Google FreeBusy: HTTP ' + response.status);
      const calendar = (await response.json()).calendars?.[calendarId];
      if (!Array.isArray(calendar?.busy) || calendar.errors?.length) throw new Error('Google FreeBusy: Kalender nicht verfügbar');
      return calendar.busy.map(({ start, end }) => ({ start: new Date(start), end: new Date(end) }));
    },

    async syncCalendar(appointment) {
      const saved = await db.appointment.findUniqueOrThrow({ where: { id: appointment.id } });
      if (saved.googleEventId) return;
      const eventId = createHash('sha256').update(saved.id).digest('hex');
      const response = await call(events + '?sendUpdates=none', 'POST', {
        id: eventId,
        summary: '[Kalenda Preview] Erstgespräch',
        start: { dateTime: saved.startTime },
        end: { dateTime: saved.endTime },
      });
      if (!response.ok && response.status !== 409) throw new Error('Google Calendar: HTTP ' + response.status);
      await db.appointment.update({ where: { id: saved.id }, data: { googleEventId: eventId } });
    },

    async sendNotification(channel, _recipient, _subject, body) {
      if (channel !== 'EMAIL') throw new Error('Die Preview unterstützt ausschließlich E-Mail.');
      const message = [
        'To: ' + testRecipient,
        'Subject: Kalenda Preview - Termin bestaetigt',
        'Content-Type: text/plain; charset=UTF-8',
        '',
        body,
      ].join('\r\n');
      const response = await call(gmailApi + '/users/me/messages/send', 'POST', {
        raw: Buffer.from(message, 'utf8').toString('base64url'),
      });
      if (!response.ok) throw new Error('Gmail: HTTP ' + response.status);
    },
  };
}

export function googleAccessToken({ clientId, clientSecret, refreshToken }) {
  let cached;
  return async () => {
    if (cached?.expiresAt > Date.now()) return cached.token;
    const response = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      signal: AbortSignal.timeout(10000),
      body: new URLSearchParams({
        grant_type: 'refresh_token', client_id: clientId, client_secret: clientSecret, refresh_token: refreshToken,
      }),
    });
    if (!response.ok) throw new Error('Google OAuth: HTTP ' + response.status);
    const result = await response.json();
    if (!result.access_token) throw new Error('Google OAuth hat keinen Access-Token geliefert.');
    cached = { token: result.access_token, expiresAt: Date.now() + (result.expires_in - 60) * 1000 };
    return cached.token;
  };
}
