import { Link } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";

import { defaultBranding, formatConfirmDescription, type Branding } from "../admin/branding";
import { applyHostAccent } from "../branding/apply-host-accent";
import { chromeFromHost, type GuestChrome } from "../branding/types";
import { BrandChrome } from "../app/branding/BrandChrome";
import { shouldShowConfirmationSent } from "../app/notifications/bookingNotifications";

import { googleCalendarUrl, icsDownloadUrl } from "./calendarExport";
import { getBookingByToken, getEventType } from "./data";
import { formatDateTime, formatDuration, guestTimeZone } from "./format";
import type { Booking, BookingSource, EventTypePublic } from "./types";

export function BookingConfirmationPage({ token }: { token: string }) {
  const [chrome, setChrome] = useState<GuestChrome>(() =>
    chromeFromHost({
      display_name: defaultBranding().name,
      subtitle: "",
      logo_url: "",
      accent_color: defaultBranding().primary,
      privacy_url: "",
      imprint_url: "",
      footer_text: "",
    }),
  );
  const branding: Branding = { ...defaultBranding(), name: chrome.name, primary: chrome.accentColor };
  const [booking, setBooking] = useState<Booking | null>(null);
  const [eventType, setEventType] = useState<EventTypePublic | null>(null);
  const [source, setSource] = useState<BookingSource | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const tz = booking?.guest_timezone ?? guestTimeZone();

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await getBookingByToken(token);
      setBooking(result.data);
      setSource(result.source);
      const slug = result.data.event_type_slug ?? "erstgespraech";
      const et = await getEventType(slug);
      setEventType(et.data);
      const c = chromeFromHost(et.data.branding);
      setChrome(c);
      applyHostAccent(c.accentColor);
    } catch (e) {
      setBooking(null);
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) {
    return (
      <main className="kalenda kalenda-page kalenda-page-booking">
        <p className="kalenda-muted">Lade Bestätigung …</p>
      </main>
    );
  }

  if (error || !booking) {
    return (
      <main className="kalenda kalenda-page kalenda-page-booking">
        <div className="kalenda-panel kalenda-stack">
          <h1 className="kalenda-title">Termin nicht gefunden</h1>
          <p className="kalenda-body">{error ?? "Dieser Link ist ungültig oder abgelaufen."}</p>
          <p>
            <Link to="/">Zur Terminübersicht</Link>
          </p>
        </div>
      </main>
    );
  }

  const location =
    eventType?.location_label?.trim() ||
    eventType?.video_hint?.trim() ||
    booking.video_url ||
    null;
  const title = eventType?.title ?? "Termin";
  const publicToken = booking.public_token ?? booking.cancel_token;
  const isFree = !(eventType?.price_cents ?? 0);
  const followSlug = eventType?.follow_up_slug?.trim() ?? "";
  const followTitle = eventType?.follow_up_title?.trim() || "Coaching-Termin";

  const gcal = googleCalendarUrl({
    title,
    startIso: booking.start,
    endIso: booking.end,
    details: [
      formatConfirmDescription(branding.confirmDescription, {
        name: booking.guest_name,
        email: booking.guest_email,
      }),
      booking.video_url ? `Video: ${booking.video_url}` : "",
    ]
      .filter(Boolean)
      .join("\n"),
    location: location ?? "",
  });

  return (
    <main className="kalenda kalenda-page kalenda-page-booking">
      <BrandChrome chrome={chrome}>
        <div className="kalenda-confirm">
          <div className="kalenda-panel kalenda-success kalenda-stack">
            <p className="kalenda-muted">Termin bestätigt</p>
            <h1 className="kalenda-title">{branding.confirmTitle || "Dein Termin ist gebucht"}</h1>
            <p className="kalenda-headline">{title}</p>
            {booking.trainer_name ? (
              <p className="kalenda-body">Host: {booking.trainer_name}</p>
            ) : (
              <p className="kalenda-body">Host: {branding.name}</p>
            )}
            <dl className="kalenda-confirm-facts">
              <div>
                <dt className="kalenda-muted">Wann</dt>
                <dd className="kalenda-body">{formatDateTime(booking.start, tz)} Uhr</dd>
              </div>
              <div>
                <dt className="kalenda-muted">Zeitzone</dt>
                <dd className="kalenda-body">{tz}</dd>
              </div>
              {eventType ? (
                <div>
                  <dt className="kalenda-muted">Dauer</dt>
                  <dd className="kalenda-body">{formatDuration(eventType.duration_minutes)}</dd>
                </div>
              ) : null}
              {location ? (
                <div>
                  <dt className="kalenda-muted">Ort</dt>
                  <dd className="kalenda-body">{location}</dd>
                </div>
              ) : null}
              <div>
                <dt className="kalenda-muted">Gast</dt>
                <dd className="kalenda-body">{booking.guest_name}</dd>
              </div>
            </dl>

            <div className="kalenda-row" style={{ flexWrap: "wrap", gap: "var(--space-3)" }}>
              <a className="kalenda-btn kalenda-btn-primary" href={icsDownloadUrl(publicToken)}>
                Zum Kalender hinzufügen (.ics)
              </a>
              <a
                className="kalenda-btn kalenda-btn-secondary"
                href={gcal}
                target="_blank"
                rel="noopener noreferrer"
              >
                Google Kalender
              </a>
            </div>

            {booking.video_url ? (
              <p className="kalenda-body">
                Video:{" "}
                <a href={booking.video_url} target="_blank" rel="noopener noreferrer">
                  {booking.video_url}
                </a>
              </p>
            ) : null}

            {isFree && followSlug ? (
              <div className="kalenda-panel-muted kalenda-stack-sm">
                <p className="kalenda-body">
                  Nächster Schritt: Wenn du weitermachen willst, buche direkt deinen{" "}
                  {followTitle}.
                </p>
                <Link
                  to="/b/$slug"
                  params={{ slug: followSlug }}
                  className="kalenda-btn kalenda-btn-primary"
                  style={{ minHeight: "var(--hit-min)", alignSelf: "flex-start" }}
                >
                  {followTitle} buchen
                </Link>
              </div>
            ) : null}

            {shouldShowConfirmationSent(booking.event_type_slug ?? "") ? (
              <p className="kalenda-status kalenda-status-ok" role="status">
                Bestätigung per E-Mail folgt in Phase 4 (SMTP).
              </p>
            ) : null}

            <p className="kalenda-muted">
              <Link to="/t/$token" params={{ token: publicToken }}>
                Termin verwalten oder absagen
              </Link>
            </p>
            {source === "fixture" ? (
              <p className="kalenda-muted">Demo-Buchung — nicht in der Datenbank gespeichert.</p>
            ) : null}
          </div>
        </div>
      </BrandChrome>
    </main>
  );
}