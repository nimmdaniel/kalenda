import { Link } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState } from "react";

import { applyBranding, loadBranding } from "../admin/branding";
import {
  attributionToAnswers,
  captureAttribution,
  hasTrackingConsent,
  setTrackingConsent,
} from "./attribution";
import { createBooking, getAvailability, getEventType } from "./data";
import {
  formatDateTime,
  formatDayChip,
  formatDuration,
  formatPrice,
  formatTime,
  groupSlotsByDay,
  guestTimeZone,
} from "./format";
import type { Booking, BookingSource, EventTypePublic, Slot } from "./types";

type Step = "day" | "slot" | "form" | "done";

type Props = {
  slug: string;
  paidQuery?: string;
};

export function BookingFlow({ slug, paidQuery }: Props) {
  const tz = useMemo(() => guestTimeZone(), []);
  const [eventType, setEventType] = useState<EventTypePublic | null>(null);
  const [slots, setSlots] = useState<Slot[] | null>(null);
  const [source, setSource] = useState<BookingSource | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [step, setStep] = useState<Step>("day");
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [selected, setSelected] = useState<Slot | null>(null);
  const [guestName, setGuestName] = useState("");
  const [guestEmail, setGuestEmail] = useState("");
  const [notes, setNotes] = useState("");
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [booking, setBooking] = useState<Booking | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [trackingConsent, setTrackingConsentState] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    try {
      const [et, avail] = await Promise.all([getEventType(slug), getAvailability(slug, tz)]);
      setEventType(et.data);
      setSlots(avail.data);
      setSource(et.source === "fixture" || avail.source === "fixture" ? "fixture" : "api");
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setSlots([]);
    }
  }, [slug, tz]);

  useEffect(() => {
    applyBranding(loadBranding());
    setTrackingConsentState(hasTrackingConsent());
    captureAttribution();
    void load();
  }, [load]);

  const byDay = useMemo(
    () => (slots ? groupSlotsByDay(slots, tz) : []),
    [slots, tz],
  );

  const daySlots = useMemo(() => {
    if (!selectedDay) return [];
    return byDay.find((d) => d.day === selectedDay)?.slots ?? [];
  }, [byDay, selectedDay]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!selected || !eventType) return;
    setSubmitting(true);
    setError(null);
    try {
      const attr = attributionToAnswers(captureAttribution());
      const created = await createBooking(
        {
          event_type_slug: slug,
          start: selected.start,
          guest_name: guestName.trim(),
          guest_email: guestEmail.trim(),
          notes: notes.trim(),
          tz,
          answers: { ...attr, ...answers },
        },
        eventType.duration_minutes,
        source === "fixture",
      );
      setBooking(created.data);
      setSource(created.source);
      setStep("done");
      if (created.data.checkout_url) {
        window.location.href = created.data.checkout_url;
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      void load();
    } finally {
      setSubmitting(false);
    }
  }

  if (booking || step === "done") {
    return (
      <Confirmation
        booking={booking}
        paid={paidQuery === "1"}
        source={source}
        tz={tz}
      />
    );
  }

  return (
    <main className="kalenda kalenda-page">
      <header className="kalenda-stack-sm">
        <h1 className="kalenda-display">{eventType?.title ?? "Termin buchen"}</h1>
        {eventType?.description ? <p className="kalenda-body">{eventType.description}</p> : null}
        {eventType ? (
          <p className="kalenda-meta">
            {formatDuration(eventType.duration_minutes)}
            {" · "}
            {formatPrice(eventType.price_cents)}
            {eventType.location ? ` · ${eventType.location}` : ""}
          </p>
        ) : null}
        {source === "fixture" ? (
          <p className="kalenda-muted">Demo-Daten — Backend nicht erreichbar oder leer.</p>
        ) : null}
      </header>

      <nav className="kalenda-steps" aria-label="Buchungsschritte">
        <span data-current={step === "day"}>1. Tag</span>
        <span aria-hidden="true">·</span>
        <span data-current={step === "slot"}>2. Uhrzeit</span>
        <span aria-hidden="true">·</span>
        <span data-current={step === "form"}>3. Angaben</span>
      </nav>

      {error ? <p className="kalenda-error" role="alert">{error}</p> : null}

      {slots === null && !error ? <p className="kalenda-muted">Lade freie Termine …</p> : null}

      {slots && slots.length === 0 && !error ? (
        <p className="kalenda-body">Keine freien Termine in den nächsten 14 Tagen.</p>
      ) : null}

      {step === "day" && byDay.length > 0 ? (
        <section className="kalenda-stack" aria-labelledby="day-heading">
          <h2 id="day-heading" className="kalenda-headline">
            Tag wählen
          </h2>
          <div className="kalenda-row">
            {byDay.map(({ day }) => {
              const chip = formatDayChip(day, tz);
              return (
                <button
                  key={day}
                  type="button"
                  className="kalenda-day"
                  aria-pressed={selectedDay === day}
                  onClick={() => {
                    setSelectedDay(day);
                    setSelected(null);
                    setStep("slot");
                  }}
                >
                  <span className="kalenda-day-label">{chip.weekday}</span>
                  <span className="kalenda-day-sub">{chip.date}</span>
                </button>
              );
            })}
          </div>
        </section>
      ) : null}

      {step === "slot" && selectedDay ? (
        <section className="kalenda-stack" aria-labelledby="slot-heading">
          <div className="kalenda-row" style={{ justifyContent: "space-between" }}>
            <h2 id="slot-heading" className="kalenda-headline">
              Uhrzeit · {formatDayChip(selectedDay, tz).date}
            </h2>
            <button
              type="button"
              className="kalenda-btn kalenda-btn-secondary"
              onClick={() => {
                setStep("day");
                setSelected(null);
              }}
            >
              Anderer Tag
            </button>
          </div>
          <div className="kalenda-row">
            {daySlots.map((s) => (
              <button
                key={s.start}
                type="button"
                className="kalenda-slot"
                aria-pressed={selected?.start === s.start}
                onClick={() => {
                  setSelected(s);
                  setStep("form");
                }}
              >
                {formatTime(s.start, tz)}
              </button>
            ))}
          </div>
        </section>
      ) : null}

      {step === "form" && selected ? (
        <form className="kalenda-panel kalenda-stack" onSubmit={submit}>
          <div className="kalenda-row" style={{ justifyContent: "space-between" }}>
            <h2 className="kalenda-headline">{formatDateTime(selected.start, tz)} Uhr</h2>
            <button
              type="button"
              className="kalenda-btn kalenda-btn-secondary"
              onClick={() => setStep("slot")}
            >
              Andere Uhrzeit
            </button>
          </div>

          <div className="kalenda-field">
            <label className="kalenda-label" htmlFor="guest-name">
              Name
            </label>
            <input
              id="guest-name"
              className="kalenda-input"
              required
              autoComplete="name"
              value={guestName}
              onChange={(e) => setGuestName(e.target.value)}
            />
          </div>

          <div className="kalenda-field">
            <label className="kalenda-label" htmlFor="guest-email">
              E-Mail
            </label>
            <input
              id="guest-email"
              className="kalenda-input"
              type="email"
              required
              autoComplete="email"
              value={guestEmail}
              onChange={(e) => setGuestEmail(e.target.value)}
            />
          </div>

          <div className="kalenda-field">
            <label className="kalenda-label" htmlFor="guest-notes">
              Anmerkungen (optional)
            </label>
            <textarea
              id="guest-notes"
              className="kalenda-textarea"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          <label className="kalenda-row">
            <input
              type="checkbox"
              checked={trackingConsent}
              onChange={(e) => {
                const on = e.target.checked;
                setTrackingConsent(on);
                setTrackingConsentState(on);
                captureAttribution();
              }}
            />
            <span className="kalenda-muted">
              Marketing-Parameter 30 Tage speichern (First-Touch, optional). UTM aus dem Link
              gehen ohnehin in diese Buchung.
            </span>
          </label>

          {(eventType?.intake_fields ?? []).map((f) => (
            <div className="kalenda-field" key={f.key}>
              <label className="kalenda-label" htmlFor={`intake-${f.key}`}>
                {f.label}
                {f.required ? " *" : ""}
              </label>
              {f.type === "textarea" ? (
                <textarea
                  id={`intake-${f.key}`}
                  className="kalenda-textarea"
                  required={f.required}
                  value={answers[f.key] ?? ""}
                  onChange={(e) => setAnswers({ ...answers, [f.key]: e.target.value })}
                />
              ) : f.type === "select" ? (
                <select
                  id={`intake-${f.key}`}
                  className="kalenda-select"
                  required={f.required}
                  value={answers[f.key] ?? ""}
                  onChange={(e) => setAnswers({ ...answers, [f.key]: e.target.value })}
                >
                  <option value="">Bitte wählen</option>
                  {(f.options ?? []).map((o) => (
                    <option key={o} value={o}>
                      {o}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  id={`intake-${f.key}`}
                  className="kalenda-input"
                  required={f.required}
                  value={answers[f.key] ?? ""}
                  onChange={(e) => setAnswers({ ...answers, [f.key]: e.target.value })}
                />
              )}
            </div>
          ))}

          <button type="submit" className="kalenda-btn kalenda-btn-primary" disabled={submitting}>
            {submitting ? "Wird gebucht …" : "Termin fixieren"}
          </button>
        </form>
      ) : null}
    </main>
  );
}

function Confirmation({
  booking,
  paid,
  source,
  tz,
}: {
  booking: Booking | null;
  paid: boolean;
  source: BookingSource | null;
  tz: string;
}) {
  if (!booking) {
    return (
      <main className="kalenda kalenda-page">
        <p className="kalenda-body">Keine Buchung gefunden.</p>
      </main>
    );
  }

  return (
    <main className="kalenda kalenda-page">
      <div className="kalenda-panel kalenda-success kalenda-stack">
        <h1 className="kalenda-title">
          {paid ? "Zahlung erfolgreich — Termin bestätigt" : "Termin bestätigt"}
        </h1>
        {booking.payment_status === "pending" ? (
          <p className="kalenda-body">Zahlung ausstehend — du wirst zur Kasse weitergeleitet …</p>
        ) : null}
        <p className="kalenda-body">{formatDateTime(booking.start, tz)} Uhr</p>
        <p className="kalenda-muted">Hallo {booking.guest_name} — Bestätigung geht an {booking.guest_email}.</p>
        {booking.video_url ? (
          <p className="kalenda-body">
            Video-Call:{" "}
            <a href={booking.video_url}>{booking.video_url}</a>
          </p>
        ) : null}
        <p className="kalenda-muted">
          Link zum Ändern oder Stornieren:{" "}
          <Link to="/t/$token" params={{ token: booking.cancel_token }}>
            Termin verwalten
          </Link>
        </p>
        {source === "fixture" ? (
          <p className="kalenda-muted">Demo-Buchung — nicht im echten Kalender gespeichert.</p>
        ) : null}
      </div>
    </main>
  );
}
