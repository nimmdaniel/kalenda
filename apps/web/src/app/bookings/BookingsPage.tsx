import { useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState } from "react";

import {
  adminFetch,
  getStoredToken,
  listAdminEventTypes,
  storeToken,
  verifyAdminToken,
} from "../../admin/api";
import { bookingUrl } from "../../admin/defaults";
import type { AdminEventType } from "../../admin/types";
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
import { ScopeFilter } from "../team/ScopeFilter";
import {
  claimUnownedBookingIds,
  filterByOwner,
  getBookingOwnerId,
  type ScopeMode,
} from "../team/ownership";

import { loadFixtureHostBookings, patchFixtureHostBooking } from "./fixtures";
import { groupBookingsByDay } from "./groupDays";
import {
  coachingStatusClass,
  coachingStatusLabel,
  filterByBucket,
  formatBookingStart,
  statusClass,
  statusLabel,
} from "./status";
import type { BookingsSearch } from "../../routes/app/bookings";

import { GymCheckBookings } from "./GymCheckBookings";
import { BookingHostDetail } from "./BookingHostDetail";
import { BookingsEmptyState } from "./BookingsEmptyState";
import { BookingsListSkeleton } from "./BookingsListSkeleton";
import type { BookingBucket, BookingSource, HostBooking, HostBookingList } from "./types";


type ConfirmKind = "cancel" | "no-show";

const PAGE_SIZE = 20;

const BUCKETS: { id: BookingBucket; label: string }[] = [
  { id: "upcoming", label: "Kommende" },
  { id: "past", label: "Vergangene" },
  { id: "cancelled", label: "Storniert" },
];

type Props = {
  urlSearch?: BookingsSearch;
};

export function BookingsPage({ urlSearch = {} }: Props) {
  const navigate = useNavigate();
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
  const [bucket, setBucket] = useState<BookingBucket>(urlSearch.bucket ?? "upcoming");
  const [scope, setScope] = useState<ScopeMode>("mine");
  const [query, setQuery] = useState(urlSearch.q ?? "");
  const [debouncedQuery, setDebouncedQuery] = useState(urlSearch.q ?? "");
  const [eventTypeFilter, setEventTypeFilter] = useState(urlSearch.eventType ?? "");
  const [dateFrom, setDateFrom] = useState(urlSearch.from ?? "");
  const [dateTo, setDateTo] = useState(urlSearch.to ?? "");
  const [eventTypes, setEventTypes] = useState<AdminEventType[]>([]);
  const [detailBooking, setDetailBooking] = useState<HostBooking | null>(null);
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

  const pushUrlFilters = useCallback(
    (patch: Partial<BookingsSearch>) => {
      const next: BookingsSearch = {
        bucket,
        q: query.trim() || undefined,
        eventType: eventTypeFilter || undefined,
        from: dateFrom || undefined,
        to: dateTo || undefined,
        ...patch,
      };
      void navigate({
        to: "/app/bookings",
        search: {
          bucket: next.bucket,
          q: next.q,
          eventType: next.eventType,
          from: next.from,
          to: next.to,
        },
        replace: true,
      });
    },
    [navigate, bucket, query, eventTypeFilter, dateFrom, dateTo],
  );

  useEffect(() => {
    if (!apiToken || apiToken === "fixture-demo") return;
    void listAdminEventTypes(apiToken)
      .then(setEventTypes)
      .catch(() => setEventTypes([]));
  }, [apiToken]);

  useEffect(() => {
    if (!detailId || !apiToken || source !== "api") {
      setDetailBooking(null);
      return;
    }
    void adminFetch<HostBooking>(`/admin/bookings/${detailId}`, apiToken)
      .then(setDetailBooking)
      .catch(() => setDetailBooking(items?.find((b) => b.id === detailId) ?? null));
  }, [detailId, apiToken, source, items]);

  const primarySlug = useMemo(() => {
    const active = eventTypes.find((t) => t.active);
    return active?.slug ?? eventTypes[0]?.slug ?? null;
  }, [eventTypes]);

  const filtersActive = Boolean(
    debouncedQuery.trim() || eventTypeFilter || dateFrom || dateTo,
  );

  const load = useCallback(
    async (opts?: { append?: boolean; cursor?: string | null }) => {
    if (!apiToken) return;
    try {
      const params = new URLSearchParams();
      params.set("status", bucket);
      const q = debouncedQuery.trim();
      if (q) params.set("q", q);
      if (eventTypeFilter) params.set("eventType", eventTypeFilter);
      if (dateFrom) params.set("from", dateFrom);
      if (dateTo) params.set("to", dateTo);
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
    [apiToken, adoptOwners, bucket, debouncedQuery, eventTypeFilter, dateFrom, dateTo],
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

  async function setCoachingOutcome(id: string, outcome: "won" | "lost") {
    setBusyId(id);
    setError(null);
    try {
      if (source === "fixture" || !apiToken) {
        patchFixtureHostBooking(id, { coaching_status: outcome });
        setItems(loadFixtureHostBookings());
      } else {
        await adminFetch<HostBooking>(`/admin/bookings/${id}/coaching-status`, apiToken, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: outcome }),
        });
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

      {apiToken !== "fixture-demo" ? <GymCheckBookings token={apiToken} /> : null}

      {user ? <ScopeFilter role={user.role} mode={scope} onChange={setScope} /> : null}

      {error ? (
        <div className="kalenda-panel kalenda-stack-sm" role="alert">
          <p className="kalenda-error" style={{ margin: 0 }}>
            {error}
          </p>
          {source === "api" ? (
            <button
              type="button"
              className="kalenda-btn kalenda-btn-secondary"
              style={{ minHeight: "var(--hit-min)", alignSelf: "flex-start" }}
              onClick={() => void load()}
            >
              Erneut versuchen
            </button>
          ) : null}
        </div>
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
            style={{ minHeight: "var(--hit-min)" }}
            aria-selected={bucket === b.id}
            onClick={() => {
              setBucket(b.id);
              setVisible(PAGE_SIZE);
              setDetailId(null);
              setRescheduleId(null);
              setConfirm(null);
              pushUrlFilters({ bucket: b.id });
            }}
          >
            {b.label}
            <span className="kalenda-segment-count">{counts[b.id]}</span>
          </button>
        ))}
      </div>

      <div className="kalenda-panel kalenda-stack-sm">
        <div className="kalenda-field">
          <label className="kalenda-label" htmlFor="bk-app-q">
            Suche (Name / E-Mail)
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
            onBlur={() => pushUrlFilters({ q: query.trim() || undefined })}
            placeholder="Gast …"
            autoComplete="off"
          />
        </div>
        <div className="kalenda-row" style={{ flexWrap: "wrap", gap: "var(--space-2)" }}>
          <div className="kalenda-field" style={{ flex: "1 1 12rem" }}>
            <label className="kalenda-label" htmlFor="bk-event-type">
              Event Type
            </label>
            <select
              id="bk-event-type"
              className="kalenda-input"
              value={eventTypeFilter}
              onChange={(e) => {
                const v = e.target.value;
                setEventTypeFilter(v);
                pushUrlFilters({ eventType: v || undefined });
              }}
            >
              <option value="">Alle</option>
              {eventTypes.map((et) => (
                <option key={et.slug} value={et.slug}>
                  {et.title}
                </option>
              ))}
            </select>
          </div>
          <div className="kalenda-field">
            <label className="kalenda-label" htmlFor="bk-from">
              Von
            </label>
            <input
              id="bk-from"
              type="date"
              className="kalenda-input"
              value={dateFrom}
              onChange={(e) => {
                setDateFrom(e.target.value);
                pushUrlFilters({ from: e.target.value || undefined });
              }}
            />
          </div>
          <div className="kalenda-field">
            <label className="kalenda-label" htmlFor="bk-to">
              Bis
            </label>
            <input
              id="bk-to"
              type="date"
              className="kalenda-input"
              value={dateTo}
              onChange={(e) => {
                setDateTo(e.target.value);
                pushUrlFilters({ to: e.target.value || undefined });
              }}
            />
          </div>
          <button
            type="button"
            className="kalenda-btn kalenda-btn-secondary"
            style={{ alignSelf: "flex-end", minHeight: "var(--hit-min)" }}
            onClick={() => {
              setQuery("");
              setDebouncedQuery("");
              setEventTypeFilter("");
              setDateFrom("");
              setDateTo("");
              pushUrlFilters({
                q: undefined,
                eventType: undefined,
                from: undefined,
                to: undefined,
              });
            }}
          >
            Filter zurücksetzen
          </button>
        </div>
      </div>

      {page === null && source === "api" ? (
        <BookingsListSkeleton />
      ) : items !== null && counts[bucket] === 0 && !filtersActive ? (
        bucket === "upcoming" ? (
          <BookingsEmptyState primarySlug={primarySlug} />
        ) : (
          <p className="kalenda-body">
            {bucket === "past" ? "Keine vergangenen Buchungen." : "Keine stornierten Buchungen."}
          </p>
        )
      ) : filtered !== null && filtered.length === 0 ? (
        <p className="kalenda-body">Keine Treffer für „{query.trim()}“.</p>
      ) : (
        <div className="kalenda-stack">
          {dayGroups!.map((group) => (
            <section key={group.dayKey} className="kalenda-stack-sm">
              <h2 className="kalenda-title">{group.label}</h2>
              {group.items.map((b) => {
            const rescheduling = rescheduleId === b.id;
            const canAct = b.status === "confirmed" || b.status === "pending_payment";

            return (
              <article key={b.id} className="kalenda-panel kalenda-stack-sm kalenda-booking-card">
                <div className="kalenda-row" style={{ justifyContent: "space-between" }}>
                  <h2 className="kalenda-title">{b.event_type_title}</h2>
                  <div className="kalenda-row" style={{ gap: "var(--space-2)" }}>
                    {coachingStatusLabel(b.coaching_status) ? (
                      <span className={coachingStatusClass(b.coaching_status)}>
                        {coachingStatusLabel(b.coaching_status)}
                      </span>
                    ) : null}
                    <span className={statusClass(b.status)}>{statusLabel(b.status)}</span>
                  </div>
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
                    style={{ minHeight: "var(--hit-min)" }}
                    onClick={() => setDetailId(b.id)}
                  >
                    Detail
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
                      {b.coaching_status === "open" && b.follow_up_slug ? (
                        <>
                          <a
                            className="kalenda-btn kalenda-btn-primary"
                            href={bookingUrl(b.follow_up_slug)}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            Folgetermin-Link
                          </a>
                          <button
                            type="button"
                            className="kalenda-btn kalenda-btn-secondary"
                            disabled={busyId === b.id}
                            onClick={() => void setCoachingOutcome(b.id, "won")}
                          >
                            Coaching gewonnen
                          </button>
                          <button
                            type="button"
                            className="kalenda-btn kalenda-btn-secondary"
                            disabled={busyId === b.id}
                            onClick={() => void setCoachingOutcome(b.id, "lost")}
                          >
                            Kein Coaching
                          </button>
                        </>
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

      {detailBooking && detailId === detailBooking.id ? (
        <BookingHostDetail
          booking={detailBooking}
          timeZone={tz}
          onClose={() => {
            setDetailId(null);
            setDetailBooking(null);
          }}
          onCancel={() => setConfirm({ id: detailBooking.id, kind: "cancel" })}
          canCancel={
            detailBooking.status === "confirmed" || detailBooking.status === "pending_payment"
          }
        />
      ) : null}
    </section>
  );
}
