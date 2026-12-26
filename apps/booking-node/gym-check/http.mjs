import { timingSafeEqual } from 'node:crypto';
import { Readable } from 'node:stream';

import { bookingIcs } from './calendar-mail.mjs';
import { GYM_CHECK_SLUG, GymCheckError } from './service.mjs';

const managedPath = /^\/api\/(?:public|booking)\/bookings\/(ord_[a-zA-Z0-9_-]{32})(?:\/(cancel|ics))?$/;

function bookingResponse(appointment, mailSent) {
  return {
    id: appointment.id, start: appointment.startTime, end: appointment.endTime,
    guest_name: appointment.clientName, guest_email: appointment.clientEmail,
    guest_timezone: appointment.timezone, status: appointment.status.toLowerCase(),
    event_type_slug: GYM_CHECK_SLUG, public_token: appointment.manageToken, cancel_token: appointment.manageToken,
    payment_status: 'none', confirmation_email_sent: mailSent,
  };
}

function authorizedOwner(req, adminToken) {
  const credential = Buffer.from(req.headers.authorization ?? '');
  const expected = Buffer.from('Bearer ' + adminToken);
  return Boolean(adminToken) && credential.length === expected.length && timingSafeEqual(credential, expected);
}

export function gymCheckHandler(service, origin, adminToken) {
  return async (req, res) => {
    res.setHeader('cache-control', 'no-store');
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname === '/api/gym-check') {
      url.pathname = '/api/' + (url.searchParams.get('route') ?? '');
    }
    function json(body, status = 200) {
      res.writeHead(status, { 'content-type': 'application/json' });
      res.end(JSON.stringify(body));
    }
    try {
      if (req.method === 'GET' && url.pathname === '/api/admin/gym-check/bookings') {
        if (!authorizedOwner(req, adminToken)) return json({ detail: 'Anmeldung erforderlich.' }, 401);
        const items = (await service.ownerBookings()).map((appointment) => bookingResponse(appointment));
        return json({ items });
      }
      if (req.method === 'GET' && url.pathname === '/api/booking/availability' && url.searchParams.get('slug') === GYM_CHECK_SLUG) {
        const from = url.searchParams.get('start_date') ?? new Date().toISOString().slice(0, 10);
        const through = url.searchParams.get('end_date') ?? from;
        return json(await service.availability(from, through));
      }
      if (req.method === 'POST' && url.pathname === '/api/public/event-types/gym-check/bookings') {
        if (Number(req.headers['content-length'] ?? 0) > 16000) return json({ detail: 'Anfrage zu groß.' }, 413);
        let payload;
        try {
          payload = req.body ?? await new Response(Readable.toWeb(req)).json();
          if (typeof payload === 'string') payload = JSON.parse(payload);
        } catch {
          return json({ detail: 'Ungültige Eingabe.' }, 422);
        }
        const { appointment, mailSent } = await service.book(payload);
        return json(bookingResponse(appointment, mailSent), 201);
      }
      const [, token, action] = managedPath.exec(url.pathname) ?? [];
      if (token) {
        if (req.method === 'POST' && action === 'cancel') {
          return json(bookingResponse(await service.cancel(token)));
        }
        if (req.method === 'GET' && action !== 'cancel') {
          const appointment = await service.lookup(token);
          if (!appointment) return json({ detail: 'Buchung nicht gefunden.' }, 404);
          if (!action) return json(bookingResponse(appointment));
          if (appointment.status !== 'CONFIRMED') return json({ detail: 'Buchung nicht gefunden.' }, 404);
          res.writeHead(200, {
            'content-type': 'text/calendar; charset=utf-8',
            'content-disposition': 'attachment; filename="gym-check.ics"',
          });
          return res.end(bookingIcs(appointment, origin));
        }
      }
      return json({ detail: 'Nicht gefunden.' }, 404);
    } catch (error) {
      if (error instanceof GymCheckError) return json({ detail: error.message }, error.status);
      if (error.code === 'SCHED_301') return json({ detail: 'Termin bereits vergeben.' }, 409);
      console.error('Gym-Check request failed', error.code ?? error.name);
      return json({ detail: 'Buchung gerade nicht verfügbar.' }, 503);
    }
  };
}
