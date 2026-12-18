import { createHash, randomBytes } from 'node:crypto';

const calendarApi = 'https://www.googleapis.com/calendar/v3';
const gmailSend = 'https://gmail.googleapis.com/gmail/v1/users/me/messages/send';
const encode = (value) => Buffer.from(value, 'utf8').toString('base64');
const foldBase64 = (value) => encode(value).match(/.{1,76}/g)?.join('\r\n') ?? '';
const icalTime = (date) => date.toISOString().replace(/[-:]|\.\d{3}/g, '');

export const eventIdentifier = (appointmentId) => createHash('sha256').update(appointmentId).digest('hex');

export function bookingIcs(booking, origin) {
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Kalenda//Gym-Check//DE',
    'BEGIN:VEVENT',
    'UID:' + booking.id + '@kalenda',
    'DTSTAMP:' + icalTime(booking.createdAt),
    'DTSTART:' + icalTime(booking.startTime),
    'DTEND:' + icalTime(booking.endTime),
    'SUMMARY:Gym-Check',
    'LOCATION:Vor Ort',
    'URL:' + new URL('/t/' + booking.manageToken, origin),
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].join('\r\n');
}

function mime({ recipient, sender, subject, body, attachment }) {
  const boundary = randomBytes(18).toString('hex');
  const header = [
    'From: ' + sender,
    'To: ' + recipient,
    'Subject: =?UTF-8?B?' + encode(subject) + '?=',
    'MIME-Version: 1.0',
  ];
  const text = ['Content-Type: text/plain; charset=UTF-8', 'Content-Transfer-Encoding: base64', '', foldBase64(body)];
  if (!attachment) return [...header, ...text, ''].join('\r\n');
  return [
    ...header, 'Content-Type: multipart/mixed; boundary="' + boundary + '"', '',
    '--' + boundary, ...text,
    '--' + boundary, 'Content-Type: text/calendar; charset=UTF-8',
    'Content-Transfer-Encoding: base64', 'Content-Disposition: attachment; filename="gym-check.ics"',
    '', foldBase64(attachment), '--' + boundary + '--', '',
  ].join('\r\n');
}

export function googleGymCheck({ calendarId, sender, owner, origin, getAccessToken, request = fetch, testRecipient }) {
  const address = /^[^<>\s\r\n@]+@[^<>\s\r\n@]+\.[^<>\s\r\n@]+$/;
  if (!calendarId || !address.test(sender) || !address.test(owner) || (testRecipient && !address.test(testRecipient))) {
    throw new Error('Unvollständige Kalender- oder Absenderkonfiguration.');
  }
  const base = calendarApi + '/calendars/' + encodeURIComponent(calendarId) + '/events';

  async function google(url, method, body, accepted) {
    const response = await request(url, {
      method,
      signal: AbortSignal.timeout(6000),
      headers: { authorization: 'Bearer ' + await getAccessToken(), 'content-type': 'application/json' },
      body: body && JSON.stringify(body),
    });
    if (!response.ok && !accepted?.includes(response.status)) throw new Error('Google HTTP ' + response.status);
    return response;
  }

  return {
    async busy(start, end) {
      const response = await google(calendarApi + '/freeBusy', 'POST', {
        timeMin: start, timeMax: end, items: [{ id: calendarId }],
      });
      const calendar = (await response.json()).calendars?.[calendarId];
      if (!Array.isArray(calendar?.busy) || calendar.errors?.length) throw new Error('Google FreeBusy: Kalender nicht verfügbar');
      return calendar.busy.map(({ start, end }) => ({ start: new Date(start), end: new Date(end) }));
    },

    async create(booking) {
      const id = eventIdentifier(booking.id);
      const event = {
        id,
        summary: 'Gym-Check – ' + booking.clientName,
        location: 'Vor Ort',
        start: { dateTime: booking.startTime },
        end: { dateTime: booking.endTime },
        extendedProperties: { private: { kalendaAppointmentId: booking.id } },
      };
      const response = await google(base + '?sendUpdates=none', 'POST', event, [409]);
      if (response.status === 409) {
        const existing = await (await google(base + '/' + id, 'GET')).json();
        if (existing.extendedProperties?.private?.kalendaAppointmentId !== booking.id) {
          throw new Error('Google-Termin gehört zu einer anderen Buchung.');
        }
      }
      return id;
    },

    async remove(booking) {
      await google(base + '/' + eventIdentifier(booking.id) + '?sendUpdates=none', 'DELETE', undefined, [404, 410]);
    },

    async notify(booking, { cancelled = false } = {}) {
      const guest = testRecipient ?? booking.clientEmail;
      const recipients = testRecipient ? [testRecipient] : [...new Set([guest, owner])];
      const subject = cancelled ? 'Gym-Check storniert' : 'Gym-Check bestätigt';
      const when = booking.startTime.toLocaleString('de-AT', { timeZone: 'Europe/Vienna', dateStyle: 'full', timeStyle: 'short' });
      const body = [
        'Hallo ' + booking.clientName + ',',
        '',
        subject + '.',
        'Wann: ' + when + ' (Wien)',
        'Wo: Vor Ort',
        'Termin verwalten: ' + new URL('/t/' + booking.manageToken, origin),
      ].join('\n');
      const attachment = cancelled ? undefined : bookingIcs(booking, origin);
      const deliveries = await Promise.allSettled(recipients.map((recipient) =>
        google(gmailSend, 'POST', {
          raw: Buffer.from(mime({ recipient, sender, subject, body, attachment }), 'utf8').toString('base64url'),
        }),
      ));
      return { guestSent: deliveries[0].status === 'fulfilled', ownerSent: deliveries.at(-1).status === 'fulfilled' };
    },
  };
}
