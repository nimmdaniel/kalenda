import { Readable } from 'node:stream';
import { bookAppointment, getAvailableSlots } from '@ordinatio/scheduling';

export function previewHandler({ db, calendar, kind, options, uiOrigin, delivery }) {
  async function availableSlots() {
    const { slots } = await getAvailableSlots(db, options);
    if (!delivery || !slots.length) return slots;
    const busy = await delivery.busy(slots[0].start, slots.at(-1).end);
    return slots.filter((slot) => !busy.some(({ start, end }) => slot.start < end && slot.end > start));
  }

  const branding = {
    display_name: 'Kalenda Testbetrieb', subtitle: '', logo_url: '', accent_color: '#b8956c',
    privacy_url: '', imprint_url: '', footer_text: '',
  };
  const event = {
    slug: kind.slug, title: kind.name, description: 'Unbezahlter Probetermin',
    duration_minutes: kind.duration, branding,
  };
  function renderBooking(appointment) {
    return {
      id: appointment.id, start: appointment.startTime, end: appointment.endTime,
      guest_name: appointment.clientName, guest_email: appointment.clientEmail,
      guest_timezone: appointment.timezone, status: appointment.status.toLowerCase(),
      event_type_slug: kind.slug, public_token: appointment.manageToken, cancel_token: appointment.manageToken,
    };
  }
  return async (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    if (!uiOrigin && url.pathname === '/api/preview') {
      url.pathname = '/api/' + (url.searchParams.get('previewPath') ?? '');
    }
    function json(body, status = 200) {
      res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' });
      res.end(JSON.stringify(body));
    }
    try {
      if (url.pathname === '/api/booking/branding') return json(branding);
      if (url.pathname === '/api/booking/eventtypes') return json([event]);
      if (url.pathname === '/api/booking/eventtypes/' + kind.slug) return json(event);
      if (url.pathname === '/api/booking/availability') return json(await availableSlots());
      if (req.method === 'POST' && url.pathname === '/api/public/event-types/' + kind.slug + '/bookings') {
        const guest = req.body ?? await new Response(Readable.toWeb(req)).json();
        if (!guest || guest.privacy_accepted !== true || guest.website) return json({ detail: 'Ungültige Eingabe' }, 422);
        const start = new Date(guest.start);
        if (!(await availableSlots()).some((slot) => slot.start.getTime() === start.getTime())) {
          return json({ detail: 'Termin nicht verfügbar' }, 409);
        }
        const booking = await bookAppointment(db, {
          calendarId: calendar.id, typeId: kind.id, startTime: start,
          timezone: guest.tz, clientName: guest.guest_name, clientEmail: guest.guest_email,
        }, delivery && { sendNotification: delivery.sendNotification });
        try {
          await delivery?.syncCalendar(booking);
        } catch (error) {
          console.error(error.message);
        }
        return json(renderBooking(await db.appointment.findUniqueOrThrow({ where: { id: booking.id } })), 201);
      }
      const token = url.pathname.match(/^\/api\/(?:public|booking)\/bookings\/([^/]+)$/)?.[1];
      if (token) {
        const booking = await db.appointment.findFirst({ where: { manageToken: token, calendarId: calendar.id } });
        return booking ? json(renderBooking(booking)) : json({ detail: 'Buchung fehlt' }, 404);
      }
      if (!uiOrigin || url.pathname.startsWith('/api/')) return json({ detail: 'Unbekannter Endpunkt' }, 404);

      const response = await fetch(uiOrigin + url.pathname + url.search);
      res.writeHead(response.status, { 'content-type': response.headers.get('content-type') ?? 'application/octet-stream' });
      if (response.body) Readable.fromWeb(response.body).pipe(res);
      else res.end();
    } catch (error) {
      if (error.code === 'SCHED_301') return json({ detail: 'Termin bereits vergeben' }, 409);
      console.error(error.message);
      return json({ detail: 'Lokaler Testserver fehlgeschlagen' }, 500);
    }
  };
}
