import { useCallback, useEffect, useMemo, useState } from "react";

import { createBooking, getAvailability, getEventType } from "../booking/data";
import {
  formatDayChip,
  formatTime,
  groupSlotsByDay,
  guestTimeZone,
} from "../booking/format";
import type { Slot } from "../booking/types";
import { adminFetch } from "./api";
import { AdminApiError } from "./types";

type Booking = {
  id: string;
  event_type_slug: string;
  event_type_title: string;
  start: string;
  end: string;
  guest_name: string;
  guest_email: string;
  notes: string;
  answers: Record<string, string>;
  status: string;
  trainer_name: string | null;
  created_at: string;
};

type Props = {
  token: string;
  onUnauthorized: () => void;
};

type ConfirmKind = "cancel" | "no-show";

const PAGE_SIZE = 20;

function statusLabel(status: string): string {
  switch (status) {
    case "confirmed":
      return "bestätigt";
    case "cancelled":
      return "storniert";
    case "no_show":
      return "no-show";
    case "pending_payment":
      return "Zahlung offen";
    default:
      return status;
  }
}

function statusClass(status: string): string {
  if (status === "confirmed") return "kalenda-status kalenda-status-ok";
  if (status === "cancelled" || status === "no_show") {
    return "kalenda-status kalenda-status-danger";
  }
  return "kalenda-status";
}

function formatStart(iso: string): string {
  return new Date(iso).toLocaleString("de-AT", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function BookingsPanel({ token, onUnauthorized }: Props) {
  const tz = useMemo(() => guestTimeZone(), []);
  const [items, setItems] = useState<Booking[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [query, setQuery] = useState("");
  const [visible, setVisible] = useState(PAGE_SIZE);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<{ id: string; kind: ConfirmKind } | null>(null);
  const [rescheduleId, setRescheduleId] = useState<string | null>(null);
  const [slots, setSlots] = useState<Slot[]>([]);
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [selectedSlot, setSelectedSlot] = useState<Slot | null>(null);
  const [durationMinutes, setDurationMinutes] = useState(30);

  const load = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (status) params.set("status", status);
      if (dateFrom) params.set("date_from", dateFrom);
      if (dateTo) params.set("date_to", dateTo);
      const res = await adminFetch<{ items: Booking[] }>(
        `/admin/bookings${params.size ? `?${params}` : ""}`,
        token,
      );
      setItems(res.items);
      setError(null);
      setVisible(PAGE_SIZE);
    } catch (err) {
      if (err instanceof AdminApiError && err.status === 401) {
        onUnauthorized();
        return;
      }
      setError(err instanceof Error ? err.message : String(err));
    }
  }, [token, status, dateFrom, dateTo, onUnauthorized]);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    if (!items) return null;
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (b) =>
        b.guest_name.toLowerCase().includes(q) ||
        b.guest_email.toLowerCase().includes(q) ||
        b.event_type_title.toLowerCase().includes(q),
    );
  }, [items, query]);

  const page = useMemo(() => {
    if (!filtered) return null;
    return filtered.slice(0, visible);
  }, [filtered, visible]);

  async function runAction(id: string, kind: ConfirmKind) {
    setBusyId(id);
    setError(null);
    setConfirm(null);
    try {
      await adminFetch<Booking>(`/admin/bookings/${id}/${kind}`, token, {
        method: "POST",
      });
      await load();
    } catch (err) {
      if (err instanceof AdminApiError && err.status === 401) onUnauthorized();
      else setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusyId(null);
    }
  }

  async function startReschedule(b: Booking) {
    setError(null);
    setBusyId(b.id);
    setRescheduleId(b.id);
    setSelectedDay(null);
    setSelectedSlot(null);
    setSlots([]);
    try {
      const et = await getEventType(b.event_type_slug);
      const avail = await getAvailability(et.data.slug, tz);
      setDurationMinutes(et.data.duration_minutes);
      setSlots(avail.data.filter((s) => s.start !== b.start));
      setExpandedId(b.id);
    } catch (err) {
      setRescheduleId(null);
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusyId(null);
    }
  }

  async function confirmReschedule(b: Booking) {
    if (!selectedSlot) return;
    setBusyId(b.id);
    setError(null);
    try {
      await createBooking(
        {
          event_type_slug: b.event_type_slug,
          start: selectedSlot.start,
          guest_name: b.guest_name,
          guest_email: b.guest_email,
          notes: b.notes,
          tz,
          answers: b.answers ?? {},
        },
        durationMinutes,
        false,
      );
      await adminFetch<Booking>(`/admin/bookings/${b.id}/cancel`, token, {
        method: "POST",
      });
      setRescheduleId(null);
      setSelectedSlot(null);
      setSlots([]);
      await load();
    } catch (err) {
      if (err instanceof AdminApiError && err.status === 401) onUnauthorized();
      else setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusyId(null);
    }
  }

  const byDay = useMemo(() => groupSlotsByDay(slots, tz), [slots, tz]);
  const daySlots = useMemo(() => {
    if (!selectedDay) return [];
    return byDay.find((d) => d.day === selectedDay)?.slots ?? [];
  }, [byDay, selectedDay]);

  return (
    <section className="kalenda-stack">
      <header className="kalenda-stack-sm">
        <h2 className="kalenda-headline">Buchungen</h2>
        <p className="kalenda-muted">
          Filter, Detail, Storno, No-Show, Umbuchen — der tägliche Ops-Blick.
        </p>
      </header>

      {error ? (
        <p className="kalenda-error" role="alert">
          {error}
        </p>
      ) : null}

      <div className="kalenda-panel kalenda-stack">
        <div className="kalenda-row" style={{ alignItems: "flex-end" }}>
          <div className="kalenda-field" style={{ minWidth: "9rem" }}>
            <label className="kalenda-label" htmlFor="bk-status">
              Status
            </label>
            <select
              id="bk-status"
              className="kalenda-select"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
            >
              <option value="">alle</option>
              <option value="confirmed">bestätigt</option>
              <option value="cancelled">storniert</option>
              <option value="no_show">no-show</option>
              <option value="pending_payment">Zahlung offen</option>
            </select>
          </div>
          <div className="kalenda-field" style={{ minWidth: "10rem" }}>
            <label className="kalenda-label" htmlFor="bk-from">
              Von
            </label>
            <input
              id="bk-from"
              type="date"
              className="kalenda-input"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
            />
          </div>
          <div className="kalenda-field" style={{ minWidth: "10rem" }}>
            <label className="kalenda-label" htmlFor="bk-to">
              Bis
            </label>
            <input
              id="bk-to"
              type="date"
              className="kalenda-input"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
            />
          </div>
        </div>
        <div className="kalenda-field">
          <label className="kalenda-label" htmlFor="bk-q">
            Suche (Name / E-Mail / Typ)
          </label>
          <input
            id="bk-q"
            type="search"
            className="kalenda-input"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setVisible(PAGE_SIZE);
            }}
            placeholder="Gast oder Event …"
            autoComplete="off"
          />
        </div>
      </div>

      {page === null ? (
        <p className="kalenda-muted">Lade …</p>
      ) : items !== null && items.length === 0 ? (
        <p className="kalenda-body">Keine Buchungen für diesen Filter.</p>
      ) : filtered !== null && filtered.length === 0 ? (
        <p className="kalenda-body">Keine Treffer für „{query.trim()}“.</p>
      ) : (
        <div className="kalenda-stack">
          {page!.map((b) => {
            const open = expandedId === b.id;
            const answerEntries = Object.entries(b.answers ?? {}).filter(
              ([, v]) => String(v).trim() !== "",
            );
            const rescheduling = rescheduleId === b.id;
            return (
              <article key={b.id} className="kalenda-panel kalenda-stack-sm">
                <div className="kalenda-row" style={{ justifyContent: "space-between" }}>
                  <h3 className="kalenda-title">{b.event_type_title}</h3>
                  <span className={statusClass(b.status)}>{statusLabel(b.status)}</span>
                </div>
                <p className="kalenda-body">{formatStart(b.start)}</p>
                <p className="kalenda-muted">
                  {b.guest_name} · {b.guest_email}
                  {b.trainer_name ? ` · Trainer: ${b.trainer_name}` : ""}
                </p>

                <div className="kalenda-row">
                  <button
                    type="button"
                    className="kalenda-btn kalenda-btn-secondary"
                    aria-expanded={open}
                    onClick={() =>
                      setExpandedId((cur) => (cur === b.id ? null : b.id))
                    }
                  >
                    {open ? "Detail schließen" : "Detail"}
                  </button>
                  {b.status === "confirmed" ? (
                    <>
                      <button
                        type="button"
                        className="kalenda-btn kalenda-btn-secondary"
                        disabled={busyId === b.id}
                        onClick={() => void startReschedule(b)}
                      >
                        Umbuchen
                      </button>
                      <button
                        type="button"
                        className="kalenda-btn kalenda-btn-secondary"
                        disabled={busyId === b.id}
                        onClick={() => setConfirm({ id: b.id, kind: "no-show" })}
                      >
                        No-Show
                      </button>
                      <button
                        type="button"
                        className="kalenda-btn kalenda-btn-danger"
                        disabled={busyId === b.id}
                        onClick={() => setConfirm({ id: b.id, kind: "cancel" })}
                      >
                        Stornieren
                      </button>
                    </>
                  ) : null}
                </div>

                {confirm?.id === b.id ? (
                  <div className="kalenda-panel-muted kalenda-stack-sm" role="alertdialog">
                    <p className="kalenda-body">
                      {confirm.kind === "cancel"
                        ? `Termin von ${b.guest_name} wirklich stornieren?`
                        : `Als No-Show markieren für ${b.guest_name}?`}
                    </p>
                    <div className="kalenda-row">
                      <button
                        type="button"
                        className={
                          confirm.kind === "cancel"
                            ? "kalenda-btn kalenda-btn-danger"
                            : "kalenda-btn kalenda-btn-primary"
                        }
                        disabled={busyId === b.id}
                        onClick={() => void runAction(b.id, confirm.kind)}
                      >
                        Ja, bestätigen
                      </button>
                      <button
                        type="button"
                        className="kalenda-btn kalenda-btn-secondary"
                        onClick={() => setConfirm(null)}
                      >
                        Abbrechen
                      </button>
                    </div>
                  </div>
                ) : null}

                {open ? (
                  <div className="kalenda-stack-sm">
                    {b.notes.trim() ? (
                      <p className="kalenda-body">
                        <span className="kalenda-label">Notizen: </span>
                        {b.notes}
                      </p>
                    ) : (
                      <p className="kalenda-muted">Keine Notizen.</p>
                    )}
                    {answerEntries.length === 0 ? (
                      <p className="kalenda-muted">Keine Intake-Antworten.</p>
                    ) : (
                      <dl className="kalenda-stack-sm">
                        {answerEntries.map(([key, value]) => (
                          <div key={key}>
                            <dt className="kalenda-label">{key}</dt>
                            <dd className="kalenda-body" style={{ margin: 0 }}>
                              {value}
                            </dd>
                          </div>
                        ))}
                      </dl>
                    )}
                    <p className="kalenda-muted">
                      Manage-Link (/t/…): Admin-API liefert kein cancel_token — Backend-Annahme
                      offen (Issue #90). Gast-Link nur aus Buchungsmail.
                    </p>
                  </div>
                ) : null}

                {rescheduling ? (
                  <div className="kalenda-panel-muted kalenda-stack">
                    <h4 className="kalenda-title">Neuen Slot wählen</h4>
                    {slots.length === 0 ? (
                      <p className="kalenda-muted">Keine freien Slots in den nächsten 14 Tagen.</p>
                    ) : (
                      <>
                        <div className="kalenda-row" role="group" aria-label="Tage">
                          {byDay.map((d) => {
                            const chip = formatDayChip(d.day, tz);
                            return (
                              <button
                                key={d.day}
                                type="button"
                                className="kalenda-day"
                                aria-pressed={selectedDay === d.day}
                                onClick={() => {
                                  setSelectedDay(d.day);
                                  setSelectedSlot(null);
                                }}
                              >
                                <span className="kalenda-day-label">{chip.weekday}</span>
                                <span className="kalenda-day-sub">
                                  {chip.date} · {d.slots.length} frei
                                </span>
                              </button>
                            );
                          })}
                        </div>
                        {selectedDay ? (
                          <div className="kalenda-row" role="group" aria-label="Uhrzeiten">
                            {daySlots.map((s) => (
                              <button
                                key={s.start}
                                type="button"
                                className="kalenda-slot"
                                aria-pressed={selectedSlot?.start === s.start}
                                onClick={() => setSelectedSlot(s)}
                              >
                                {formatTime(s.start, tz)}
                              </button>
                            ))}
                          </div>
                        ) : null}
                        <div className="kalenda-row">
                          <button
                            type="button"
                            className="kalenda-btn kalenda-btn-primary"
                            disabled={!selectedSlot || busyId === b.id}
                            onClick={() => void confirmReschedule(b)}
                          >
                            Umbuchen bestätigen
                          </button>
                          <button
                            type="button"
                            className="kalenda-btn kalenda-btn-secondary"
                            onClick={() => {
                              setRescheduleId(null);
                              setSlots([]);
                              setSelectedSlot(null);
                            }}
                          >
                            Abbrechen
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                ) : null}
              </article>
            );
          })}

          {filtered && filtered.length > visible ? (
            <button
              type="button"
              className="kalenda-btn kalenda-btn-secondary"
              onClick={() => setVisible((n) => n + PAGE_SIZE)}
            >
              Mehr laden ({filtered.length - visible} übrig)
            </button>
          ) : null}
        </div>
      )}
    </section>
  );
}
