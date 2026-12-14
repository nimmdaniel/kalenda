import { useCallback, useEffect, useMemo, useState } from "react";

import {
  adminFetch,
  getStoredToken,
  storeToken,
  verifyAdminToken,
} from "../../admin/api";
import { AdminApiError } from "../../admin/types";
import { useAuth } from "../../auth/AuthProvider";
import { createBooking, getAvailability, getEventType } from "../../booking/data";
import {
  formatDayChip,
  formatTime,
  groupSlotsByDay,
  guestTimeZone,
} from "../../booking/format";
import type { Slot } from "../../booking/types";
import { notificationStatusesForBooking } from "../notifications/bookingNotifications";
import { ScopeFilter } from "../team/ScopeFilter";
import {
  claimUnownedBookingIds,
  filterByOwner,
  getBookingOwnerId,
  type ScopeMode,
} from "../team/ownership";

import { loadFixtureHostBookings, patchFixtureHostBooking } from "./fixtures";
import { groupBookingsByDay } from "./groupDays";
import { filterByBucket, formatBookingStart, statusClass, statusLabel } from "./status";
import type { BookingBucket, BookingSource, HostBooking, HostBookingList } from "./types";


function notifStatusClass(state: "sent" | "scheduled" | "skipped"): string {
  if (state === "sent") return "kalenda-status kalenda-status-ok";
  if (state === "scheduled") return "kalenda-status kalenda-status-warn";
  return "kalenda-status";
}

function notifStateLabel(state: "sent" | "scheduled" | "skipped"): string {
  if (state === "sent") return "Gesendet";
  if (state === "scheduled") return "Geplant";
  return "Übersprungen";
}


type ConfirmKind = "cancel" | "no-show";

const PAGE_SIZE = 20;

const BUCKETS: { id: BookingBucket; label: string }[] = [
  { id: "upcoming", label: "Kommende" },
  { id: "past", label: "Vergangene" },
  { id: "cancelled", label: "Storniert" },
];

export function BookingsPage() {
  const { user } = useAuth();
  const tz = useMemo(() => guestTimeZone(), []);
  const [apiToken, setApiToken] = useState<string | null>(() => getStoredToken());
  const [tokenDraft, setTokenDraft] = useState("");
  const [tokenError, setTokenError] = useState<string | null>(null);
  const [tokenChecking, setTokenChecking] = useState(false);

  const [items, setItems] = useState<HostBooking[] | null>(null);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [apiCounts, setApiCounts] = useState<{ upcoming: number; past: number; cancelled: number } | null>(
    null,
  );
  const [source, setSource] = useState<BookingSource>("api");
  const [error, setError] = useState<string | null>(null);
  const [bucket, setBucket] = useState<BookingBucket>("upcoming");
  const [scope, setScope] = useState<ScopeMode>("mine");
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [visible, setVisible] = useState(PAGE_SIZE);
  const [cancelReason, setCancelReason] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<{ id: string; kind: ConfirmKind } | null>(null);
  const [rescheduleId, setRescheduleId] = useState<string | null>(null);
  const [slots, setSlots] = useState<Slot[]>([]);
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [selectedSlot, setSelectedSlot] = useState<Slot | null>(null);
  const [durationMinutes, setDurationMinutes] = useState(30);

  const adoptOwners = useCallback(
    (list: HostBooking[]) => {
      if (user?.id) {
        claimUnownedBookingIds(
          list.map((b) => b.id),
          user.id,
        );
      }
      return list;
    },
    [user?.id],
  );

  useEffect(() => {
    const t = window.setTimeout(() => setDebouncedQuery(query), 300);
    return () => window.clearTimeout(t);
  }, [query]);

  const load = useCallback(
    async (opts?: { append?: boolean; cursor?: string | null }) => {
    if (!apiToken) return;
    try {
      const params = new URLSearchParams();
      params.set("status", bucket);
      const q = debouncedQuery.trim();
      if (q) params.set("q", q);
      if (opts?.cursor) params.set("cursor", opts.cursor);
      const data = await adminFetch<HostBookingList>(
        `/admin/bookings?${params.toString()}`,
        apiToken,
      );
      setNextCursor(data.next_cursor);
      if (data.counts) setApiCounts(data.counts);
      const owned = adoptOwners(data.items);
      setItems((prev) => (opts?.append && prev ? [...prev, ...owned] : owned));
      setSource("api");
      setError(null);
      setVisible(PAGE_SIZE);
    } catch (err) {
      if (err instanceof AdminApiError && err.status === 401) {
        setApiToken(null);
        setError("API-Token ungültig — bitte neu verbinden.");
        return;
      }
      // Offline / empty API → fixture demo store
      const demo = adoptOwners(loadFixtureHostBookings());
      setItems(demo);
      setSource("fixture");
      setError(
        err instanceof Error
          ? `API nicht erreichbar — Demo-Buchungen. (${err.message})`
          : "API nicht erreichbar — Demo-Buchungen.",
      );
      setVisible(PAGE_SIZE);
      setNextCursor(null);
    }
  },
    [apiToken, adoptOwners, bucket, debouncedQuery],
  );

  useEffect(() => {
    if (apiToken === "fixture-demo") {
      setItems(adoptOwners(loadFixtureHostBookings()));
      setSource("fixture");
      setError(null);
      return;
    }
    void load();
  }, [load, apiToken, adoptOwners]);


  async function connectToken(e: React.FormEvent) {
    e.preventDefault();
    setTokenChecking(true);
    setTokenError(null);
    const token = tokenDraft.trim();
    try {
      await verifyAdminToken(token);
      storeToken(token);
      setApiToken(token);
      setTokenDraft("");
    } catch (err) {
      setTokenError(err instanceof Error ? err.message : String(err));
    } finally {
      setTokenChecking(false);
    }
  }

  const scopedItems = useMemo(() => {
    if (!items) return null;
    return filterByOwner(items, {
      mode: scope,
      role: user?.role ?? "host",
      userId: user?.id ?? "",
      ownerOf: (b) => getBookingOwnerId(b.id),
    });
  }, [items, scope, user?.id, user?.role]);

  const bucketed = useMemo(() => {
    if (!scopedItems) return null;
    if (source === "api") {
      return scopedItems;
    }
    return filterByBucket(scopedItems, bucket);
  }, [scopedItems, bucket, source]);

  const filtered = useMemo(() => {
    if (!bucketed) return null;
    if (source === "api") return bucketed;
    const q = query.trim().toLowerCase();
    if (!q) return bucketed;
    return bucketed.filter(
      (b) =>
        b.guest_name.toLowerCase().includes(q) ||
        b.guest_email.toLowerCase().includes(q) ||
        b.event_type_title.toLowerCase().includes(q),
    );
  }, [bucketed, query, source]);

  const page = useMemo(() => {
    if (!filtered) return null;
    return filtered.slice(0, visible);
  }, [filtered, visible]);

  const counts = useMemo(() => {
    if (apiCounts && source === "api") return apiCounts;
    if (!items) return { upcoming: 0, past: 0, cancelled: 0 };
    return {
      upcoming: filterByBucket(items, "upcoming").length,
      past: filterByBucket(items, "past").length,
      cancelled: filterByBucket(items, "cancelled").length,
    };
  }, [items, apiCounts, source]);

  const dayGroups = useMemo(() => {
    if (!page) return null;
    return groupBookingsByDay(page, tz);
  }, [page, tz]);

  async function runAction(id: string, kind: ConfirmKind) {
    setBusyId(id);
    setError(null);
    setConfirm(null);
    try {
      if (source === "fixture" || !apiToken) {
        patchFixtureHostBooking(id, {
          status: kind === "cancel" ? "cancelled" : "no_show",
        });
        setItems(loadFixtureHostBookings());
      } else {
        if (kind === "cancel") {
          await adminFetch<HostBooking>(`/admin/bookings/${id}/cancel`, apiToken, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              reason: cancelReason.trim() || undefined,
            }),
          });
        } else {
          await adminFetch<HostBooking>(`/admin/bookings/${id}/${kind}`, apiToken, {
            method: "POST",
          });
        }
        setCancelReason("");
        await load();
      }
    } catch (err) {
      if (err instanceof AdminApiError && err.status === 401) {
        setApiToken(null);
      } else {
        setError(err instanceof Error ? err.message : String(err));
      }
    } finally {
      setBusyId(null);
    }
  }

  async function startReschedule(b: HostBooking) {
    setError(null);
    setBusyId(b.id);
    setRescheduleId(b.id);
    setSelectedDay(null);
    setSelectedSlot(null);
    setSlots([]);
    setDetailId(b.id);
    try {
      const et = await getEventType(b.event_type_slug);
      const avail = await getAvailability(et.data.slug, tz);
      setDurationMinutes(et.data.duration_minutes);
      setSlots(avail.data.filter((s) => s.start !== b.start));
    } catch (err) {
      setRescheduleId(null);
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusyId(null);
    }
  }

  async function confirmReschedule(b: HostBooking) {
    if (!selectedSlot) return;
    setBusyId(b.id);
    setError(null);
    try {
      if (source === "fixture" || !apiToken) {
        const end = new Date(
          new Date(selectedSlot.start).getTime() + durationMinutes * 60_000,
        ).toISOString();
        patchFixtureHostBooking(b.id, {
          start: selectedSlot.start,
          end,
          status: "confirmed",
        });
        setItems(loadFixtureHostBookings());
      } else {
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
        await adminFetch<HostBooking>(`/admin/bookings/${b.id}/cancel`, apiToken, {
          method: "POST",
        });
        await load();
      }
      setRescheduleId(null);
      setSelectedSlot(null);
      setSlots([]);
    } catch (err) {
      if (err instanceof AdminApiError && err.status === 401) setApiToken(null);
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

  if (!apiToken) {
    return (
      <section className="kalenda-stack">
        <header className="kalenda-stack-sm">
          <h1 className="kalenda-headline">Buchungen</h1>
          <p className="kalenda-muted">
            Für Live-Daten braucht die App den Admin-API-Token (Mock-Login ≠ API-Auth). Ohne
            Token kannst du unten Demo-Daten laden.
          </p>
        </header>
        {tokenError ? (
          <p className="kalenda-error" role="alert">
            {tokenError}
          </p>
        ) : null}
        <form className="kalenda-panel kalenda-stack" onSubmit={connectToken}>
          <div className="kalenda-field">
            <label className="kalenda-label" htmlFor="bk-api-token">
              ADMIN_TOKEN
            </label>
            <input
              id="bk-api-token"
              className="kalenda-input"
              type="password"
              autoComplete="off"
              value={tokenDraft}
              onChange={(e) => setTokenDraft(e.target.value)}
              required
            />
          </div>
          <button
            type="submit"
            className="kalenda-btn kalenda-btn-primary"
            disabled={tokenChecking || !tokenDraft.trim()}
          >
            {tokenChecking ? "Prüfe …" : "Verbinden"}
          </button>
        </form>
        <button
          type="button"
          className="kalenda-btn kalenda-btn-secondary"
          onClick={() => {
            storeToken("fixture-demo");
            setApiToken("fixture-demo");
            const demo = adoptOwners(loadFixtureHostBookings());
            setItems(demo);
            setSource("fixture");
            setError(null);
          }}
        >
          Demo-Buchungen öffnen
        </button>
      </section>
    );
  }

  return (
    <section className="kalenda-stack">
      <header className="kalenda-stack-sm">
        <h1 className="kalenda-headline">Buchungen</h1>
        <p className="kalenda-muted">
          Kommende, vergangene und stornierte Termine — Detail, Umbuchen, Storno.
        </p>
      </header>

      {user ? <ScopeFilter role={user.role} mode={scope} onChange={setScope} /> : null}

      {error ? (
        <p className="kalenda-error" role="alert">
          {error}
        </p>
      ) : null}

      {source === "fixture" ? (
        <p className="kalenda-muted">Demo-Daten — Änderungen bleiben lokal in diesem Browser.</p>
      ) : null}

      <div className="kalenda-segment" role="tablist" aria-label="Buchungsfilter">
        {BUCKETS.map((b) => (
          <button
            key={b.id}
            type="button"
            role="tab"
            className="kalenda-segment-btn"
            aria-selected={bucket === b.id}
            onClick={() => {
              setBucket(b.id);
              setVisible(PAGE_SIZE);
              setDetailId(null);
              setRescheduleId(null);
              setConfirm(null);
            }}
          >
            {b.label}
            <span className="kalenda-segment-count">{counts[b.id]}</span>
          </button>
        ))}
      </div>

      <div className="kalenda-field">
        <label className="kalenda-label" htmlFor="bk-app-q">
          Suche (Name / E-Mail / Typ)
        </label>
        <input
          id="bk-app-q"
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

      {page === null ? (
        <p className="kalenda-muted">Lade …</p>
      ) : items !== null && counts[bucket] === 0 ? (
        <p className="kalenda-body">
          {bucket === "upcoming"
            ? "Keine kommenden Buchungen."
            : bucket === "past"
              ? "Keine vergangenen Buchungen."
              : "Keine stornierten Buchungen."}
        </p>
      ) : filtered !== null && filtered.length === 0 ? (
        <p className="kalenda-body">Keine Treffer für „{query.trim()}“.</p>
      ) : (
        <div className="kalenda-stack">
          {dayGroups!.map((group) => (
            <section key={group.dayKey} className="kalenda-stack-sm">
              <h2 className="kalenda-title">{group.label}</h2>
              {group.items.map((b) => {
            const open = detailId === b.id;
            const answerEntries = Object.entries(b.answers ?? {}).filter(
              ([, v]) => String(v).trim() !== "",
            );
            const rescheduling = rescheduleId === b.id;
            const canAct = b.status === "confirmed" || b.status === "pending_payment";

            return (
              <article key={b.id} className="kalenda-panel kalenda-stack-sm kalenda-booking-card">
                <div className="kalenda-row" style={{ justifyContent: "space-between" }}>
                  <h2 className="kalenda-title">{b.event_type_title}</h2>
                  <span className={statusClass(b.status)}>{statusLabel(b.status)}</span>
                </div>
                <p className="kalenda-body">{formatBookingStart(b.start, tz)}</p>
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
                      setDetailId((cur) => (cur === b.id ? null : b.id))
                    }
                  >
                    {open ? "Detail schließen" : "Detail"}
                  </button>
                  {canAct && bucket !== "cancelled" ? (
                    <>
                      <button
                        type="button"
                        className="kalenda-btn kalenda-btn-secondary"
                        disabled={busyId === b.id}
                        onClick={() => void startReschedule(b)}
                      >
                        Umbuchen
                      </button>
                      {bucket === "past" ? (
                        <button
                          type="button"
                          className="kalenda-btn kalenda-btn-secondary"
                          disabled={busyId === b.id || b.status === "no_show"}
                          onClick={() => setConfirm({ id: b.id, kind: "no-show" })}
                        >
                          No-Show
                        </button>
                      ) : null}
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
                    {confirm.kind === "cancel" ? (
                      <div className="kalenda-field">
                        <label className="kalenda-label" htmlFor={`cancel-reason-${b.id}`}>
                          Grund (optional)
                        </label>
                        <textarea
                          id={`cancel-reason-${b.id}`}
                          className="kalenda-input"
                          rows={2}
                          value={cancelReason}
                          onChange={(e) => setCancelReason(e.target.value)}
                        />
                      </div>
                    ) : null}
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
                  <div className="kalenda-booking-detail kalenda-stack-sm">
                    <dl className="kalenda-confirm-facts">
                      <div>
                        <dt className="kalenda-muted">Ende</dt>
                        <dd className="kalenda-body">{formatBookingStart(b.end, tz)}</dd>
                      </div>
                      <div>
                        <dt className="kalenda-muted">Event-Slug</dt>
                        <dd className="kalenda-body kalenda-token">{b.event_type_slug}</dd>
                      </div>
                      <div>
                        <dt className="kalenda-muted">Buchungs-ID</dt>
                        <dd className="kalenda-body kalenda-token">{b.id}</dd>
                      </div>
                      <div>
                        <dt className="kalenda-muted">Erstellt</dt>
                        <dd className="kalenda-body">{formatBookingStart(b.created_at, tz)}</dd>
                      </div>
                    </dl>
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
                    <div className="kalenda-stack-sm">
                      <h3 className="kalenda-label">Notifications (Stub)</h3>
                      <ul className="kalenda-notif-status-list">
                        {notificationStatusesForBooking(b.event_type_slug, {
                          bookingStartIso: b.start,
                          status: b.status,
                        }).map((n, i) => (
                          <li key={`${n.kind}-${i}`} className="kalenda-notif-status-row">
                            <span className={notifStatusClass(n.state)}>
                              {notifStateLabel(n.state)}
                            </span>
                            <span className="kalenda-body">{n.label}</span>
                            {n.detail ? (
                              <span className="kalenda-muted">{n.detail}</span>
                            ) : null}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                ) : null}

                {rescheduling ? (
                  <div className="kalenda-panel-muted kalenda-stack">
                    <h3 className="kalenda-title">Neuen Slot wählen</h3>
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
            </section>
          ))}

          {source === "api" && nextCursor ? (
            <button
              type="button"
              className="kalenda-btn kalenda-btn-secondary"
              onClick={() => void load({ append: true, cursor: nextCursor })}
            >
              Mehr laden
            </button>
          ) : filtered && filtered.length > visible ? (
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

      {source === "fixture" ? (
        <button
          type="button"
          className="kalenda-btn kalenda-btn-secondary"
          onClick={() => {
            localStorage.removeItem("kalenda_fixture_host_bookings");
            setItems(loadFixtureHostBookings());
          }}
        >
          Demo zurücksetzen
        </button>
      ) : null}
    </section>
  );
}
