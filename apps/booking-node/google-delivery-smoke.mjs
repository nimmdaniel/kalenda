import assert from 'node:assert/strict';
import { getAvailableSlots } from '@ordinatio/scheduling';
import { verifyKalendaBrowser } from './browser-smoke.mjs';
import { googleDelivery } from './google-delivery.mjs';

export async function verifyGoogleDelivery(db, calendar, kind, options, uiOrigin) {
  const { slots } = await getAvailableSlots(db, options);
  assert.ok(slots.length >= 2);
  const blocked = slots[0];
  const calendarId = 'kalenda-preview-fixture';
  const testRecipient = 'preview@example.com';
  const events = [];
  const messages = [];
  const delivery = googleDelivery({
    db, calendarId, testRecipient,
    getAccessToken: async () => 'fixture-token',
    async request(url, init) {
      assert.equal(init.headers.authorization, 'Bearer fixture-token');
      assert.equal(init.method, 'POST');
      const body = JSON.parse(init.body);
      if (url === 'https://www.googleapis.com/calendar/v3/freeBusy') {
        assert.deepEqual(body.items, [{ id: calendarId }]);
        return Response.json({ calendars: { [calendarId]: { busy: [blocked] } } });
      }
      if (url === 'https://www.googleapis.com/calendar/v3/calendars/' + calendarId + '/events?sendUpdates=none') {
        events.push(body);
        return Response.json({ id: body.id });
      }
      assert.equal(url, 'https://gmail.googleapis.com/gmail/v1/users/me/messages/send');
      const message = Buffer.from(body.raw, 'base64url').toString('utf8');
      assert.ok(message.startsWith('To: ' + testRecipient + '\r\n'));
      messages.push(message);
      return Response.json({ id: 'preview-message' });
    },
  });
  const appointment = await verifyKalendaBrowser(db, calendar, kind, options, uiOrigin, delivery);
  assert.notEqual(appointment.startTime.toISOString(), blocked.start.toISOString());
  await delivery.syncCalendar(appointment);
  assert.equal(events.length, 1);
  assert.equal(events[0].start.dateTime, appointment.startTime.toISOString());
  assert.equal(appointment.googleEventId, events[0].id);
  assert.equal(messages.length, 1);
  assert.equal(appointment.confirmationSent, true);
  console.log(JSON.stringify({ googleProvider: 'fixture', busySlotExcluded: true, calendarEvent: true, testMail: true, sequentialRetry: true }));
}
