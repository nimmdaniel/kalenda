import { Link } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState } from "react";

import {
  cancelBookingByToken,
  createBooking,
  getAvailability,
  getBookingByToken,
  getEventType,
} from "./data";
import {
  formatDateTime,
  formatDayChip,
  formatTime,
  groupSlotsByDay,
  guestTimeZone,
} from "./format";
import type { Booking, BookingSource, EventTypePublic, Slot } from "./types";

type View = "load" | "missing" | "show" | "confirm-cancel" | "pick-day" | "pick-slot" | "done-cancel" | "done-reschedule";

export function ManageBooking({ token }: { token: string }) {
  const tz = useMemo(() => guestTimeZone(), []);
  const [view, setView] = useState<View>("load");
  const [booking, setBooking] = useState<Booking | null>(null);
  const [source, setSource] = useState<BookingSource | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [eventType, setEventType] = useState<EventTypePublic | null>(null);
  const [slots, setSlots] = useState<Slot[]>([]);
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [selected, setSelected] = useState<Slot | null>(null);
  const [replacement, setReplacement] = useState<Booking | null>(null);

  const load = useCallback(async () => {
    setError(null);
    setView("load");
    try {
      const result = await getBookingByToken(token);
      setBooking(result.data);
      setSource(result.source);
      setView("show");
    } catch (e) {
      setBooking(null);
      setError(e instanceof Error ? e.message : String(e));
      setView("missing");
    }
  }, [token]);

  useEffect(() => {
    void load();
  }, [load]);

  const byDay = useMemo(() => groupSlotsByDay(slots, tz), [slots, tz]);
  const daySlots = useMemo(() => {
    if (!selectedDay) return [];
    return byDay.find((d) => d.day === selectedDay)?.slots ?? [];
  }, [byDay, selectedDay]);

  const cancelled = booking?.status === "cancelled";
  const slug = booking?.event_type_slug ?? eventType?.slug ?? "";

  async function startReschedule() {
    if (!booking || cancelled) return;
    setError(null);
    setBusy(true);
    try {
      const et = await getEventType(slug || "erstgespraech");
      const avail = await getAvailability(et.data.slug, tz);
      setEventType(et.data);
      setSlots(avail.data.filter((s) => s.start !== booking.start));
      setSource(et.source === "fixture" || avail.source === "fixture" ? "fixture" : source);
      setSelectedDay(null);
      setSelected(null);
      setView("pick-day");
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  async function confirmCancel() {
    if (!booking) return;
    setBusy(true);
    setError(null);
    try {
      const result = await cancelBookingByToken(token, source === "fixture");
      setBooking(result.data);
      setSource(result.source);
      setView("done-cancel");
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setView("show");
    } finally {
      setBusy(false);
    }
  }

  async function confirmReschedule() {
    if (!booking || !selected || !eventType) return;
    setBusy(true);
    setError(null);
    try {
      const created = await createBooking(
        {
          event_type_slug: eventType.slug,
          start: selected.start,
          guest_name: booking.guest_name,
          guest_email: booking.guest_email,
          notes: "",
          tz,
          answers: {},
        },
        eventType.duration_minutes,
        source === "fixture",
      );
      try {
        await cancelBookingByToken(token, source === "fixture" || created.source === "fixture");
      } catch {
        setReplacement(created.data);
        setError("Neuer Termin steht. Den alten Termin bitte noch einmal absagen.");
        setView("done-reschedule");
        return;
      }
      setReplacement(created.data);
      setView("done-reschedule");
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  if (view === "load") {
    return (
      <main className="kalenda kalenda-page">
        <p className="kalenda-muted" aria-busy="true">
          Termin wird geladen …
        </p>
      </main>
    );
  }

  if (view === "missing" || !booking) {
    return (
      <main className="kalenda kalenda-page">
        <h1 className="kalenda-display">Termin nicht gefunden</h1>
        <p className="kalenda-error" role="alert">
          {error ?? "Dieser Link ist ungültig oder abgelaufen."}
        </p>
        <Link to="/" className="kalenda-btn kalenda-btn-secondary">
          Zur Terminübersicht
        </Link>
      </main>
    );
  }

  if (view === "done-cancel") {
    return (
      <main className="kalenda kalenda-page">
        <div className="kalenda-panel kalenda-stack">
          <h1 className="kalenda-title">Termin abgesagt</h1>
          <p className="kalenda-body">{formatDateTime(booking.start, tz)} Uhr findet nicht statt.</p>
          {source === "fixture" ? (
            <p className="kalenda-muted">Demo — nicht im echten Kalender gespeichert.</p>
          ) : null}
          {slug ? (
            <Link to="/daniel/$slug" params={{ slug }} className="kalenda-btn kalenda-btn-primary">
              Neuen Termin buchen
            </Link>
          ) : (
            <Link to="/" className="kalenda-btn kalenda-btn-primary">
              Neuen Termin buchen
            </Link>
          )}
        </div>
      </main>
    );
  }

  if (view === "done-reschedule" && replacement) {
    return (
      <main className="kalenda kalenda-page">
        <div className="kalenda-panel kalenda-success kalenda-stack">
          <h1 className="kalenda-title">Termin umgebucht</h1>
          <p className="kalenda-body">{formatDateTime(replacement.start, tz)} Uhr</p>
          <p className="kalenda-muted">
            Bestätigung geht an {replacement.guest_email}.
          </p>
          {error ? <p className="kalenda-error" role="alert">{error}</p> : null}
          {source === "fixture" ? (
            <p className="kalenda-muted">Demo — nicht im echten Kalender gespeichert.</p>
          ) : null}
          <Link
            to="/t/$token"
            params={{ token: replacement.cancel_token }}
            className="kalenda-btn kalenda-btn-secondary"
          >
            Termin verwalten
          </Link>
        </div>
      </main>
    );
  }

  if (view === "pick-day" || view === "pick-slot") {
    return (
      <main className="kalenda kalenda-page">
        <header className="kalenda-stack-sm">
          <h1 className="kalenda-display">Umbuchen</h1>
          <p className="kalenda-muted">Bisher: {formatDateTime(booking.start, tz)} Uhr</p>
        </header>
        {error ? <p className="kalenda-error" role="alert">{error}</p> : null}
        {view === "pick-day" ? (
          <section className="kalenda-stack" aria-labelledby="day-heading">
            <h2 id="day-heading" className="kalenda-headline">
              Neuen Tag wählen
            </h2>
            {byDay.length === 0 ? (
              <p className="kalenda-body">Keine freien Termine in den nächsten 14 Tagen.</p>
            ) : (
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
                        setView("pick-slot");
                      }}
                    >
                      <span className="kalenda-day-label">{chip.weekday}</span>
                      <span className="kalenda-day-sub">{chip.date}</span>
                    </button>
                  );
                })}
              </div>
            )}
            <button type="button" className="kalenda-btn kalenda-btn-secondary" onClick={() => setView("show")}>
              Abbrechen
            </button>
          </section>
        ) : (
          <section className="kalenda-stack" aria-labelledby="slot-heading">
            <h2 id="slot-heading" className="kalenda-headline">
              Neue Uhrzeit
              {selectedDay ? ` · ${formatDayChip(selectedDay, tz).date}` : ""}
            </h2>
            <div className="kalenda-slot-list" role="listbox" aria-label="Neue Uhrzeit">
              {daySlots.map((s) => (
                <button
                  key={s.start}
                  type="button"
                  role="option"
                  className="kalenda-slot kalenda-slot-block"
                  aria-selected={selected?.start === s.start}
                  aria-pressed={selected?.start === s.start}
                  onClick={() => setSelected(s)}
                >
                  {formatTime(s.start, tz)}
                </button>
              ))}
            </div>
            <div className="kalenda-row">
              <button
                type="button"
                className="kalenda-btn kalenda-btn-secondary"
                onClick={() => {
                  setView("pick-day");
                  setSelected(null);
                }}
              >
                Anderer Tag
              </button>
              <button
                type="button"
                className="kalenda-btn kalenda-btn-secondary"
                disabled={!selected || busy}
                onClick={() => void confirmReschedule()}
              >
                {busy ? "Wird umgebucht …" : "Neuen Termin fixieren"}
              </button>
            </div>
          </section>
        )}
      </main>
    );
  }

  return (
    <main className="kalenda kalenda-page">
      <header className="kalenda-stack-sm">
        <h1 className="kalenda-display">Dein Termin</h1>
        <p className="kalenda-body">{formatDateTime(booking.start, tz)} Uhr</p>
        <p className="kalenda-muted">
          {booking.guest_name} · {booking.guest_email}
        </p>
        {cancelled ? <p className="kalenda-muted">Dieser Termin ist abgesagt.</p> : null}
        {source === "fixture" ? (
          <p className="kalenda-muted">Demo-Daten — Backend nicht erreichbar oder leer.</p>
        ) : null}
      </header>

      {error ? <p className="kalenda-error" role="alert">{error}</p> : null}

      {view === "confirm-cancel" ? (
        <div className="kalenda-panel kalenda-stack">
          <h2 className="kalenda-headline">Termin wirklich absagen?</h2>
          <p className="kalenda-body">Der Termin fällt aus. Das lässt sich hier nicht rückgängig machen.</p>
          <div className="kalenda-row">
            <button
              type="button"
              className="kalenda-btn kalenda-btn-secondary"
              disabled={busy}
              onClick={() => setView("show")}
            >
              Doch nicht
            </button>
            <button
              type="button"
              className="kalenda-btn kalenda-btn-danger-ghost"
              disabled={busy}
              onClick={() => void confirmCancel()}
            >
              {busy ? "Wird abgesagt …" : "Termin absagen"}
            </button>
          </div>
        </div>
      ) : cancelled ? (
        slug ? (
          <Link to="/daniel/$slug" params={{ slug }} className="kalenda-btn kalenda-btn-primary">
            Neuen Termin buchen
          </Link>
        ) : (
          <Link to="/" className="kalenda-btn kalenda-btn-primary">
            Zur Terminübersicht
          </Link>
        )
      ) : (
        <div className="kalenda-row">
          <button
            type="button"
            className="kalenda-btn kalenda-btn-primary"
            disabled={busy}
            onClick={() => void startReschedule()}
          >
            {busy ? "Lade Zeiten …" : "Umbuchen"}
          </button>
          <button
            type="button"
            className="kalenda-btn kalenda-btn-danger-ghost"
            disabled={busy}
            onClick={() => setView("confirm-cancel")}
          >
            Absagen
          </button>
        </div>
      )}
    </main>
  );
}
