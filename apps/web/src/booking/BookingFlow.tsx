import { Link } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import {
  applyBranding,
  formatConfirmDescription,
  loadBranding,
  type Branding,
} from "../admin/branding";
import { Alert } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";

import { BrandChrome } from "../app/branding/BrandChrome";
import {
  annotateSlotsWithConflicts,
  conflictBannerText,
  type SlotWithConflict,
} from "../app/connections/conflictStub";
import { loadConnections } from "../app/connections/store";
import { shouldShowConfirmationSent } from "../app/notifications/bookingNotifications";
import { getEventTypeMeta, LOCATION_LABELS } from "../app/event-types/meta";
import { captureAttribution } from "./attribution";
import { BookingInviteeForm } from "./BookingInviteeForm";
import { monthStart, parseIsoDay, todayIsoDay } from "./calendar";
import type { BookingFlowSearch } from "./bookingSearch";
import { clearFormDraft } from "./formDraft";
import { getAvailability, getBookingByToken, getEventType } from "./data";
import {
  formatDateTime,
  formatDayChip,
  formatDuration,
  formatPrice,
  formatTime,
  formatTimezoneLabelShort,
  groupSlotsByDay,
  guestTimeZone,
} from "./format";
import { hostInitials } from "./hostDisplay";
import { MonthCalendar } from "./MonthCalendar";
import { TimezoneSelect } from "./TimezoneSelect";
import type { Booking, BookingSource, EventTypePublic, Slot } from "./types";



type Step = "pick" | "form" | "done";

type Props = {
  slug: string;
  paidQuery?: string;
  urlSearch?: BookingFlowSearch;
  onSearchChange?: (patch: Partial<BookingFlowSearch>) => void;
  /** Iframe / widget surface — tighter chrome. */
  embed?: boolean;
  hideHeader?: boolean;
  theme?: "light" | "dark" | "auto";
  /** Hex without # or with # — overrides branding primary for this view. */
  primaryOverride?: string;
};

export function BookingFlow({
  slug,
  paidQuery,
  urlSearch = {},
  onSearchChange,
  embed = false,
  hideHeader = false,
  theme = "auto",
  primaryOverride,
}: Props) {
  const detectedTz = useMemo(() => guestTimeZone(), []);
  const [tz, setTz] = useState(detectedTz);
  const prevTzRef = useRef(detectedTz);
  const [branding, setBranding] = useState<Branding>(() => loadBranding());
  const [eventType, setEventType] = useState<EventTypePublic | null>(null);
  const [slots, setSlots] = useState<SlotWithConflict[] | null>(null);
  const [conflictHint, setConflictHint] = useState<string | null>(null);
  const [source, setSource] = useState<BookingSource | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [step, setStep] = useState<Step>("pick");
  const [viewDay, setViewDay] = useState(() => {
    const today = todayIsoDay(detectedTz);
    const { year, monthIndex } = parseIsoDay(today);
    return monthStart(year, monthIndex);
  });
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [selected, setSelected] = useState<Slot | null>(null);
  const [booking, setBooking] = useState<Booking | null>(null);
  const [slotStale, setSlotStale] = useState<string | null>(null);

  const meta = useMemo(() => getEventTypeMeta(slug), [slug]);

  const load = useCallback(async () => {
    setError(null);
    try {
      const [et, avail] = await Promise.all([getEventType(slug), getAvailability(slug, tz)]);
      const connections = loadConnections();
      setEventType(et.data);
      setSlots(annotateSlotsWithConflicts(avail.data, connections));
      setConflictHint(conflictBannerText(connections));
      setSource(et.source === "fixture" || avail.source === "fixture" ? "fixture" : "api");
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setSlots([]);
      setConflictHint(null);
    }
  }, [slug, tz]);


  useEffect(() => {
    let b = loadBranding();
    if (primaryOverride) {
      const hex = primaryOverride.startsWith("#")
        ? primaryOverride
        : `#${primaryOverride}`;
      if (/^#[0-9a-fA-F]{6}$/.test(hex)) {
        b = { ...b, primary: hex };
      }
    }
    // Light is product default. Never strip data-theme — that let OS/Tailwind
    // dark hints win. Only embed ?theme=dark may pin dark.
    document.documentElement.setAttribute(
      "data-theme",
      theme === "dark" ? "dark" : "light",
    );
    applyBranding(b);
    setBranding(b);
    captureAttribution();
    return () => {
      document.documentElement.setAttribute("data-theme", "light");
    };
  }, [primaryOverride, theme, embed]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (prevTzRef.current === tz) return;
    prevTzRef.current = tz;
    setSelectedDay(null);
    setSelected(null);
    setStep("pick");
    setSlotStale("Zeitzone geändert — bitte Tag und Uhrzeit erneut wählen.");
    onSearchChange?.({ day: undefined, slot: undefined, step: undefined, token: undefined });
    const today = todayIsoDay(tz);
    const { year, monthIndex } = parseIsoDay(today);
    setViewDay(monthStart(year, monthIndex));
  }, [tz, onSearchChange]);

  useEffect(() => {
    const token = urlSearch.token;
    if (!token) return;
    let cancelled = false;
    void getBookingByToken(token).then((res) => {
      if (cancelled) return;
      setBooking(res.data);
      setStep("done");
    }).catch((e) => {
      if (cancelled) return;
      setError(e instanceof Error ? e.message : String(e));
    });
    return () => {
      cancelled = true;
    };
  }, [urlSearch.token]);

  const byDay = useMemo(
    () => (slots ? groupSlotsByDay(slots, tz) : []),
    [slots, tz],
  );

  const availableDays = useMemo(() => new Set(byDay.map((d) => d.day)), [byDay]);

  useEffect(() => {
    if (urlSearch.token || !slots || slots.length === 0) return;
    const { day, slot, step: urlStep } = urlSearch;
    if (!day) return;
    if (!availableDays.has(day)) {
      setSlotStale("Der gewählte Tag ist nicht mehr verfügbar.");
      return;
    }
    setSelectedDay(day);
    setSlotStale(null);
    if (!slot) {
      setSelected(null);
      setStep("pick");
      return;
    }
    const match = slots.find((s) => s.start === slot);
    if (!match) {
      setSelected(null);
      setStep("pick");
      setSlotStale("Die gewählte Uhrzeit ist nicht mehr frei — bitte erneut wählen.");
      return;
    }
    setSelected(match);
    setStep(urlStep === "form" ? "form" : "pick");
  }, [slots, availableDays, urlSearch.day, urlSearch.slot, urlSearch.step, urlSearch.token]);

  const daySlots = useMemo(() => {
    if (!selectedDay) return [];
    return byDay.find((d) => d.day === selectedDay)?.slots ?? [];
  }, [byDay, selectedDay]);

  const chromeBranding: Branding = hideHeader
    ? {
        ...branding,
        headerHtml: "",
        footerHtml: "",
        showPoweredBy: embed ? false : branding.showPoweredBy,
      }
    : branding;

  const showConfirmation = Boolean(booking) || Boolean(urlSearch.token);

  if (showConfirmation && urlSearch.token && !booking) {
    return (
      <main className="kalenda kalenda-page kalenda-page-booking">
        <p className="kalenda-muted" aria-busy="true">
          Buchung wird geladen …
        </p>
      </main>
    );
  }

  if (showConfirmation && booking) {
    return (
      <Confirmation
        booking={booking}
        paid={paidQuery === "1"}
        source={source}
        tz={tz}
        eventSlug={slug}
        eventTitle={eventType?.title}
        branding={chromeBranding}
        durationMinutes={eventType?.duration_minutes}
        location={eventType?.location}
      />
    );
  }


  const locationLabel =
    eventType?.location?.trim() ||
    LOCATION_LABELS[meta.location_type] ||
    null;

  return (
    <main
      className={
        embed
          ? "kalenda kalenda-page kalenda-page-booking kalenda-page-embed"
          : "kalenda kalenda-page kalenda-page-booking"
      }
    >
      <BrandChrome branding={chromeBranding}>
      {!embed ? (
        <p className="kalenda-booking-back">
          <Link to="/">← Alle Termine</Link>
        </p>
      ) : null}
      <div className="kalenda-booking">
        <aside
          className={
            hideHeader
              ? "kalenda-booking-host kalenda-booking-host-compact"
              : "kalenda-booking-host"
          }
          aria-labelledby="booking-event-title"
        >
          <div className="kalenda-booking-host-top">
            {branding.logoDataUrl ? (
              <img
                src={branding.logoDataUrl}
                alt=""
                className="kalenda-booking-logo kalenda-booking-avatar-round"
              />
            ) : (
              <span
                className="kalenda-booking-avatar kalenda-booking-avatar-round"
                style={{ background: branding.primary }}
                aria-hidden="true"
              >
                {hostInitials(branding.name)}
              </span>
            )}
            <div className="kalenda-stack-sm">
              <p className="kalenda-booking-host-name">{branding.name}</p>
              <p className="kalenda-booking-host-role">Host</p>
            </div>
          </div>
          <h1 id="booking-event-title" className="kalenda-booking-event-title">
            {eventType?.title ?? "Termin buchen"}
          </h1>
          {eventType ? (
            <ul className="kalenda-booking-facts">
              <li>
                <span className="kalenda-booking-fact-label">Dauer</span>
                <span className="kalenda-booking-fact-value">
                  {formatDuration(eventType.duration_minutes)}
                </span>
              </li>
              <li>
                <span className="kalenda-booking-fact-label">Preis</span>
                <span className="kalenda-booking-fact-value">
                  {formatPrice(eventType.price_cents)}
                </span>
              </li>
              {locationLabel ? (
                <li>
                  <span className="kalenda-booking-fact-label">Ort</span>
                  <span className="kalenda-booking-fact-value">{locationLabel}</span>
                </li>
              ) : null}
            </ul>
          ) : null}
          {!hideHeader ? (
            <div className="kalenda-booking-aside-copy kalenda-stack-sm">
              {eventType?.description ? (
                <p className="kalenda-body kalenda-booking-desc">{eventType.description}</p>
              ) : (
                <p className="kalenda-body kalenda-booking-desc">
                  Wähle Datum und Uhrzeit — du erhältst danach eine Bestätigung.
                </p>
              )}
              {locationLabel ? (
                <p className="kalenda-muted">
                  Format: {LOCATION_LABELS[meta.location_type]}
                  {eventType?.location?.trim() ? ` · ${eventType.location.trim()}` : ""}
                </p>
              ) : null}
            </div>
          ) : null}
          {source === "fixture" ? (
            <p className="kalenda-booking-demo">Demo-Daten — Backend nicht erreichbar oder leer.</p>
          ) : null}
          {selected ? (
            <div className="kalenda-booking-summary kalenda-stack-sm">
              <p className="kalenda-booking-fact-label">Gewählt</p>
              <p className="kalenda-booking-fact-value">
                {formatDateTime(selected.start, tz)} Uhr
              </p>
              <p className="kalenda-booking-demo">{formatTimezoneLabelShort(tz)}</p>
            </div>
          ) : selectedDay ? (
            <div className="kalenda-booking-summary kalenda-stack-sm">
              <p className="kalenda-booking-fact-label">Tag</p>
              <p className="kalenda-booking-fact-value">
                {formatDayChip(selectedDay, tz).weekday}, {formatDayChip(selectedDay, tz).date}
              </p>
            </div>
          ) : null}
        </aside>

        <section className="kalenda-booking-main" aria-label="Terminwahl">
          <ol className="kalenda-booking-steps" aria-label="Buchungsschritte">
            <li
              data-current={step === "pick" && !selectedDay ? "true" : undefined}
              data-done={Boolean(selectedDay) || step === "form" || showConfirmation ? "true" : undefined}
            >
              <span className="kalenda-booking-step-num">1</span>
              Datum
            </li>
            <li
              data-current={Boolean(selectedDay) && step === "pick" ? "true" : undefined}
              data-done={step === "form" || showConfirmation ? "true" : undefined}
            >
              <span className="kalenda-booking-step-num">2</span>
              Zeit
            </li>
            <li
              data-current={step === "form" ? "true" : undefined}
              data-done={showConfirmation ? "true" : undefined}
            >
              <span className="kalenda-booking-step-num">3</span>
              Angaben
            </li>
            <li data-current={showConfirmation ? "true" : undefined}>
              <span className="kalenda-booking-step-num">4</span>
              Bestätigung
            </li>
          </ol>


          {error ? <Alert>{error}</Alert> : null}

          {slotStale ? (
            <Alert role="status">{slotStale}</Alert>
          ) : null}

          {conflictHint ? (
            <p className="kalenda-conflict-banner" role="status">
              {conflictHint} Blockierte Zeiten sind durchgestrichen.
            </p>
          ) : null}

          {slots === null && !error ? (
            <div className="kalenda-booking-loading kalenda-stack-sm" aria-busy="true">
              <p className="kalenda-booking-demo">Lade freie Termine …</p>
              <Skeleton className="kalenda-catalog-skeleton" />
            </div>
          ) : null}

          {step === "pick" ? (
            <div className="kalenda-booking-pick">
              <div className="kalenda-booking-cal-col">
                <h2 className="kalenda-booking-panel-title">
                  {selectedDay ? "Datum" : "Datum wählen"}
                </h2>
                {slots && slots.length === 0 && !error ? (
                  <p className="kalenda-cal-empty" role="status">
                    Keine freien Termine in den nächsten 14 Tagen.
                  </p>
                ) : null}

                {slots !== null && byDay.length > 0 ? (
                  <MonthCalendar
                    viewDay={viewDay}
                    selectedDay={selectedDay}
                    todayDay={todayIsoDay(tz)}
                    availableDays={availableDays}
                    onSelectDay={(day) => {
                      setSelectedDay(day);
                      setSelected(null);
                      setSlotStale(null);
                      onSearchChange?.({ day, slot: undefined, step: "pick", token: undefined });
                    }}
                    onViewChange={setViewDay}
                  />
                ) : null}

                {slots !== null && byDay.length === 0 && slots.length > 0 ? (
                  <p className="kalenda-cal-empty" role="status">
                    Keine Tage mit freien Slots in der aktuellen Ansicht.
                  </p>
                ) : null}

                <TimezoneSelect
                  value={tz}
                  detected={detectedTz}
                  onChange={setTz}
                  compact
                />
              </div>

              <div className="kalenda-booking-slots-col">
                {selectedDay ? (
                  <>
                    <div className="kalenda-row" style={{ justifyContent: "space-between" }}>
                      <h2 className="kalenda-booking-panel-title">
                        {formatDayChip(selectedDay, tz).weekday},{" "}
                        {formatDayChip(selectedDay, tz).date}
                      </h2>
                      <button
                        type="button"
                        className="kalenda-btn kalenda-btn-secondary"
                        onClick={() => {
                          setSelectedDay(null);
                          setSelected(null);
                          onSearchChange?.({ day: undefined, slot: undefined, step: "pick" });
                        }}
                      >
                        Zurück
                      </button>
                    </div>
                    {daySlots.length === 0 ? (
                      <p className="kalenda-cal-empty" role="status">
                        An diesem Tag keine freien Zeiten.
                      </p>
                    ) : (
                      <div className="kalenda-slot-list" role="listbox" aria-label="Uhrzeiten">
                        {daySlots.map((s) => {
                          const blocked =
                            "blockedByCalendar" in s &&
                            Boolean((s as SlotWithConflict).blockedByCalendar);
                          return (
                            <button
                              key={s.start}
                              type="button"
                              role="option"
                              className={
                                blocked
                                  ? "kalenda-slot kalenda-slot-block kalenda-slot-blocked"
                                  : "kalenda-slot kalenda-slot-block"
                              }
                              aria-selected={selected?.start === s.start}
                              aria-pressed={selected?.start === s.start}
                              aria-disabled={blocked}
                              disabled={blocked}
                              title={
                                blocked
                                  ? `Blockiert durch verbundenen Kalender${
                                      (s as SlotWithConflict).blockedBy
                                        ? `: ${(s as SlotWithConflict).blockedBy}`
                                        : ""
                                    }`
                                  : undefined
                              }
                              onClick={() => {
                                if (blocked) return;
                                setSelected(s);
                                setStep("form");
                                setSlotStale(null);
                                onSearchChange?.({
                                  day: selectedDay ?? undefined,
                                  slot: s.start,
                                  step: "form",
                                  token: undefined,
                                });
                              }}
                            >
                              {formatTime(s.start, tz)}
                              {blocked ? (
                                <span className="kalenda-slot-blocked-hint">Kalender</span>
                              ) : null}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </>
                ) : byDay.length > 0 ? (
                  <div className="kalenda-booking-slots-empty" aria-hidden="true">
                    <p className="kalenda-muted">Uhrzeiten</p>
                    <p className="kalenda-booking-demo">
                      Nach der Tageswahl erscheinen hier die freien Zeiten.
                    </p>
                  </div>
                ) : null}
              </div>
            </div>
          ) : null}

          {step === "form" && selected && eventType ? (
            <BookingInviteeForm
              slug={slug}
              eventType={eventType}
              selected={selected}
              tz={tz}
              source={source}
              locationLabel={locationLabel}
              intakeFields={eventType.intake_fields ?? []}
              onChangeTime={() => {
                setStep("pick");
                setSelected(null);
                onSearchChange?.({ slot: undefined, step: "pick" });
              }}
              onConflict={() => {
                setStep("pick");
                setSelected(null);
                setSelectedDay(null);
                void load();
              }}
              onBooked={async (token, checkoutUrl) => {
                if (checkoutUrl) {
                  window.location.href = checkoutUrl;
                  return;
                }
                clearFormDraft(slug);
                const res = await getBookingByToken(token);
                setBooking(res.data);
                setStep("done");
                onSearchChange?.({
                  token,
                  day: undefined,
                  slot: undefined,
                  step: undefined,
                });
              }}
            />
          ) : null}
        </section>
      </div>
      </BrandChrome>
    </main>
  );
}

function Confirmation({
  booking,
  paid,
  source,
  tz,
  eventSlug,
  eventTitle,
  branding,
  durationMinutes,
  location,
}: {
  booking: Booking | null;
  paid: boolean;
  source: BookingSource | null;
  tz: string;
  eventSlug: string;
  eventTitle?: string;
  branding: Branding;
  durationMinutes?: number;
  location?: string | null;
}) {

  if (!booking) {
    return (
      <main className="kalenda kalenda-page kalenda-page-booking">
        <p className="kalenda-body">Keine Buchung gefunden.</p>
      </main>
    );
  }

  const title = paid
    ? "Zahlung erfolgreich — Termin bestätigt"
    : branding.confirmTitle;

  return (
    <main className="kalenda kalenda-page kalenda-page-booking">
      <BrandChrome branding={branding}>
      <div className="kalenda-confirm">
        <div className="kalenda-panel kalenda-success kalenda-stack">
          {branding.logoDataUrl ? (
            <img src={branding.logoDataUrl} alt="" className="kalenda-brand-logo" />
          ) : null}
          <p className="kalenda-muted">{branding.name}</p>
          <h1 className="kalenda-title">{title}</h1>
          {eventTitle ? <p className="kalenda-headline">{eventTitle}</p> : null}
          {booking.payment_status === "pending" ? (
            <p className="kalenda-body">Zahlung ausstehend — du wirst zur Kasse weitergeleitet …</p>
          ) : null}
          <dl className="kalenda-confirm-facts">
            <div>
              <dt className="kalenda-muted">Wann</dt>
              <dd className="kalenda-body">{formatDateTime(booking.start, tz)} Uhr</dd>
            </div>
            <div>
              <dt className="kalenda-muted">Zeitzone</dt>
              <dd className="kalenda-body">{formatTimezoneLabelShort(tz)}</dd>
            </div>
            {durationMinutes != null ? (
              <div>
                <dt className="kalenda-muted">Dauer</dt>
                <dd className="kalenda-body">{formatDuration(durationMinutes)}</dd>
              </div>
            ) : null}
            {location ? (
              <div>
                <dt className="kalenda-muted">Ort</dt>
                <dd className="kalenda-body">{location}</dd>
              </div>
            ) : null}
          </dl>
          <p className="kalenda-body">
            {formatConfirmDescription(branding.confirmDescription, {
              name: booking.guest_name,
              email: booking.guest_email,
            })}
          </p>
          {shouldShowConfirmationSent(eventSlug) ? (
            <p className="kalenda-status kalenda-status-ok" role="status">
              Confirmation email sent
              <span className="kalenda-muted"> — Mock bis SMTP-Backend</span>
            </p>
          ) : null}
          {booking.video_url ? (
            <p className="kalenda-body">
              Video-Call:{" "}
              <a href={booking.video_url}>{booking.video_url}</a>
            </p>
          ) : null}
          <p className="kalenda-muted">
            <Link to="/t/$token" params={{ token: booking.cancel_token }}>
              {branding.confirmCta}
            </Link>
          </p>
          {source === "fixture" ? (
            <p className="kalenda-muted">Demo-Buchung — nicht im echten Kalender gespeichert.</p>
          ) : null}
        </div>
      </div>
      </BrandChrome>
    </main>
  );
}
