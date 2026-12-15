import { Link } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { defaultBranding, formatConfirmDescription, type Branding } from "../admin/branding";
import { applyHostAccent } from "../branding/apply-host-accent";
import { fetchPublicHostBranding } from "../branding/api";
import { chromeFromHost, type GuestChrome } from "../branding/types";
import { Alert } from "@/components/ui/alert";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";

import { BrandChrome } from "../app/branding/BrandChrome";
import {
  annotateSlotsWithConflicts,
  conflictBannerText,
  type SlotWithConflict,
} from "../app/connections/conflictStub";
import { loadConnections } from "../app/connections/store";
import { shouldShowConfirmationSent } from "../app/notifications/bookingNotifications";
import { captureAttribution } from "./attribution";
import { BookingInviteeForm } from "./BookingInviteeForm";
import { addMonths, monthStart, parseIsoDay, todayIsoDay } from "./calendar";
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
import { googleCalendarUrl, icsDownloadUrl } from "./calendarExport";
import { FollowUpOffer } from "./FollowUpOffer";
import { MonthCalendar } from "./MonthCalendar";
import { TimezoneSelect } from "./TimezoneSelect";
import type { Booking, BookingSource, EventTypePublic, Slot } from "./types";
import { BookingApiError } from "./types";
import { useBookingStepAnnounce } from "./useBookingStepAnnounce";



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
};

function legacyBranding(chrome: GuestChrome): Branding {
  const base = defaultBranding();
  return {
    ...base,
    name: chrome.name,
    primary: chrome.accentColor,
    logoDataUrl: chrome.logoUrl || null,
    showPoweredBy: chrome.showPoweredBy,
  };
}

const EMPTY_HOST: GuestChrome = chromeFromHost({
  display_name: "",
  subtitle: "",
  logo_url: "",
  accent_color: "#b8956c",
  privacy_url: "",
  imprint_url: "",
  footer_text: "",
});

export function BookingFlow({
  slug,
  paidQuery,
  urlSearch = {},
  onSearchChange,
  embed = false,
  hideHeader = false,
  theme = "auto",
}: Props) {
  const detectedTz = useMemo(() => guestTimeZone(), []);
  const [tz, setTz] = useState(detectedTz);
  const prevTzRef = useRef(detectedTz);
  const [guestChrome, setGuestChrome] = useState<GuestChrome>(EMPTY_HOST);
  const [eventType, setEventType] = useState<EventTypePublic | null>(null);
  const [slots, setSlots] = useState<SlotWithConflict[] | null>(null);
  const [conflictHint, setConflictHint] = useState<string | null>(null);
  const [source, setSource] = useState<BookingSource | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [slugNotFound, setSlugNotFound] = useState(false);

  const [step, setStep] = useState<Step>("pick");
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [viewDay, setViewDay] = useState(() => {
    const anchor = urlSearch.day ?? todayIsoDay(detectedTz);
    const { year, monthIndex } = parseIsoDay(anchor);
    return monthStart(year, monthIndex);
  });
  const [selected, setSelected] = useState<Slot | null>(null);
  const [booking, setBooking] = useState<Booking | null>(null);
  const [slotStale, setSlotStale] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    setSlugNotFound(false);
    try {
      const [et, avail] = await Promise.all([getEventType(slug), getAvailability(slug, tz)]);
      const connections = loadConnections();
      const chrome = chromeFromHost(et.data.branding);
      setGuestChrome(chrome);
      applyHostAccent(chrome.accentColor);
      setEventType(et.data);
      setSlots(annotateSlotsWithConflicts(avail.data, connections));
      setConflictHint(conflictBannerText(connections));
      setSource(et.source === "fixture" || avail.source === "fixture" ? "fixture" : "api");
    } catch (e) {
      if (e instanceof BookingApiError && e.status === 404) {
        setSlugNotFound(true);
        setEventType(null);
        setSlots([]);
        setConflictHint(null);
        try {
          const remote = await fetchPublicHostBranding();
          const chrome = chromeFromHost(remote);
          setGuestChrome(chrome);
          applyHostAccent(chrome.accentColor);
        } catch {
          /* keep EMPTY_HOST */
        }
        return;
      }
      setError(e instanceof Error ? e.message : String(e));
      setSlots([]);
      setConflictHint(null);
    }
  }, [slug, tz]);


  useEffect(() => {
    document.documentElement.setAttribute(
      "data-theme",
      theme === "dark" ? "dark" : "light",
    );
    const utm = new URLSearchParams();
    if (urlSearch.utm_source) utm.set("utm_source", urlSearch.utm_source);
    if (urlSearch.utm_medium) utm.set("utm_medium", urlSearch.utm_medium);
    if (urlSearch.utm_campaign) utm.set("utm_campaign", urlSearch.utm_campaign);
    captureAttribution(utm.size ? `?${utm.toString()}` : undefined);
    return () => {
      document.documentElement.setAttribute("data-theme", "light");
    };
  }, [theme, urlSearch.utm_source, urlSearch.utm_medium, urlSearch.utm_campaign]);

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
    const anchor = selectedDay ?? todayIsoDay(tz);
    const { year, monthIndex } = parseIsoDay(anchor);
    setViewDay(monthStart(year, monthIndex));
  }, [selectedDay, tz]);

  const nextFreeDay = useMemo(() => {
    const { year, monthIndex } = addMonths(viewDay, 1);
    const boundary = monthStart(year, monthIndex);
    const upcoming = byDay.find((d) => d.day >= boundary)?.day;
    if (upcoming) return upcoming;
    const start = monthStart(parseIsoDay(viewDay).year, parseIsoDay(viewDay).monthIndex);
    const inView = byDay.some((d) => d.day >= start && d.day < boundary);
    if (inView) return null;
    const today = todayIsoDay(tz);
    return byDay.find((d) => d.day >= today)?.day ?? byDay[0]?.day ?? null;
  }, [byDay, tz, viewDay]);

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

  const suggestedDay = useMemo(() => {
    if (!slots || byDay.length === 0) return null;
    if (!selectedDay) return byDay[0]?.day ?? null;
    if (daySlots.length > 0) return null;
    const idx = byDay.findIndex((d) => d.day === selectedDay);
    if (idx < 0) return byDay[0]?.day ?? null;
    return byDay[idx + 1]?.day ?? null;
  }, [slots, byDay, selectedDay, daySlots.length]);

  const goToForm = useCallback(() => {
    if (!selected) return;
    setStep("form");
    setSlotStale(null);
    onSearchChange?.({
      day: selectedDay ?? undefined,
      slot: selected.start,
      step: "form",
      token: undefined,
    });
  }, [selected, selectedDay, onSearchChange]);

  const showConfirmation = Boolean(booking) || Boolean(urlSearch.token);
  const priceLine = eventType ? formatPrice(eventType.price_cents) : null;
  const placeLabel = eventType?.location_label?.trim() || null;
  const videoHint = eventType?.video_hint?.trim() || null;

  const { liveMessage, pickDateTitleRef, pickTimeTitleRef } = useBookingStepAnnounce({
    step,
    selectedDay,
    showConfirmation: showConfirmation && Boolean(booking),
    tz,
  });

  useEffect(() => {
    if (!slugNotFound) return;
    document.getElementById("kalenda-slug-missing-title")?.focus();
  }, [slugNotFound]);

  if (slugNotFound) {
    return (
      <main className="kalenda kalenda-page kalenda-page-booking">
        <BrandChrome chrome={guestChrome} showPoweredBy={embed ? false : undefined}>
          <Card className="kalenda-stack">
            <CardContent className="kalenda-stack">
              <h1 className="kalenda-title" id="kalenda-slug-missing-title" tabIndex={-1}>
                Termin nicht gefunden
              </h1>
              <p className="kalenda-body">
                Dieser Buchungslink ist ungültig oder der Termintyp ist nicht mehr aktiv.
              </p>
              <p>
                <Link to="/">← Alle Termine</Link>
              </p>
            </CardContent>
          </Card>
        </BrandChrome>
      </main>
    );
  }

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
        chrome={guestChrome}
        branding={legacyBranding(guestChrome)}
        durationMinutes={eventType?.duration_minutes}
        location={placeLabel || videoHint || undefined}
        followUpSlug={eventType?.follow_up_slug}
        followUpTitle={eventType?.follow_up_title}
        followUpDuration={eventType?.follow_up_duration_minutes}
        followUpPrice={eventType?.follow_up_price_cents}
      />
    );
  }

  const locationLabel = placeLabel || videoHint;

  return (
    <main
      className={
        embed
          ? "kalenda kalenda-page kalenda-page-booking kalenda-page-embed"
          : "kalenda kalenda-page kalenda-page-booking"
      }
    >
      <BrandChrome chrome={guestChrome} showPoweredBy={embed ? false : undefined}>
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
            <Avatar className="kalenda-booking-host-avatar" style={{ background: guestChrome.accentColor }}>
              {guestChrome.logoUrl ? (
                <AvatarImage
                  src={guestChrome.logoUrl}
                  alt=""
                  className="kalenda-booking-logo kalenda-booking-avatar-round"
                />
              ) : null}
              <AvatarFallback className="kalenda-booking-avatar-fallback">
                {hostInitials(guestChrome.name)}
              </AvatarFallback>
            </Avatar>
            <div className="kalenda-stack-sm">
              {!eventType ? (
                <>
                  <Skeleton className="kalenda-host-skeleton-line" />
                  <Skeleton className="kalenda-host-skeleton-line kalenda-host-skeleton-short" />
                </>
              ) : (
                <>
                  <p className="kalenda-booking-host-name">{guestChrome.name}</p>
                  <p className="kalenda-booking-host-role">
                    {guestChrome.subtitle?.trim() || "Host"}
                  </p>
                </>
              )}
            </div>
          </div>
          <h1 id="booking-event-title" className="kalenda-booking-event-title">
            {eventType?.title ??
              (slots === null ? <Skeleton className="kalenda-host-skeleton-title" /> : "Termin buchen")}
          </h1>
          {!eventType && slots === null ? (
            <div className="kalenda-stack-sm" aria-busy="true">
              <Skeleton className="kalenda-host-skeleton-line" />
              <Skeleton className="kalenda-host-skeleton-line" />
              <Skeleton className="kalenda-host-skeleton-para" />
            </div>
          ) : null}
          {eventType ? (
            <ul className="kalenda-booking-facts">
              <li>
                <span className="kalenda-booking-fact-label">Dauer</span>
                <span className="kalenda-booking-fact-value">
                  {formatDuration(eventType.duration_minutes)}
                </span>
              </li>
              {priceLine ? (
                <li>
                  <span className="kalenda-booking-fact-label">Preis</span>
                  <span className="kalenda-booking-fact-value">{priceLine}</span>
                </li>
              ) : null}
              {placeLabel ? (
                <li>
                  <span className="kalenda-booking-fact-label">Ort</span>
                  <span className="kalenda-booking-fact-value">{placeLabel}</span>
                </li>
              ) : null}
              {videoHint ? (
                <li>
                  <span className="kalenda-booking-fact-label">Video</span>
                  <span className="kalenda-booking-fact-value">{videoHint}</span>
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
          <div
            className="kalenda-visually-hidden"
            aria-live="polite"
            aria-atomic="true"
          >
            {liveMessage}
          </div>
          <ol className="kalenda-booking-steps" aria-label="Buchungsschritte">
            <li
              aria-current={step === "pick" && !selectedDay && !showConfirmation ? "step" : undefined}
              data-current={step === "pick" && !selectedDay ? "true" : undefined}
              data-done={Boolean(selectedDay) || step === "form" || showConfirmation ? "true" : undefined}
            >
              <span className="kalenda-booking-step-num">1</span>
              Datum
            </li>
            <li
              aria-current={Boolean(selectedDay) && step === "pick" && !showConfirmation ? "step" : undefined}
              data-current={Boolean(selectedDay) && step === "pick" ? "true" : undefined}
              data-done={step === "form" || showConfirmation ? "true" : undefined}
            >
              <span className="kalenda-booking-step-num">2</span>
              Zeit
            </li>
            <li
              aria-current={step === "form" ? "step" : undefined}
              data-current={step === "form" ? "true" : undefined}
              data-done={showConfirmation ? "true" : undefined}
            >
              <span className="kalenda-booking-step-num">3</span>
              Angaben
            </li>
            <li
              aria-current={showConfirmation ? "step" : undefined}
              data-current={showConfirmation ? "true" : undefined}
            >
              <span className="kalenda-booking-step-num">4</span>
              Bestätigung
            </li>
          </ol>


          {error && step !== "pick" ? (
            <Alert role="alert" className="kalenda-stack-sm">
              <p>{error}</p>
              <Button type="button" variant="primary" onClick={() => void load()}>
                Erneut versuchen
              </Button>
            </Alert>
          ) : null}

          {slotStale ? (
            <Alert role="status">{slotStale}</Alert>
          ) : null}

          {conflictHint ? (
            <p className="kalenda-conflict-banner" role="status">
              {conflictHint} Blockierte Zeiten sind durchgestrichen.
            </p>
          ) : null}

          {slots === null && !error && step !== "pick" ? (
            <div className="kalenda-booking-loading kalenda-stack-sm" aria-busy="true">
              <Skeleton className="kalenda-host-skeleton-para" />
              <Skeleton className="kalenda-host-skeleton-para" />
              <div className="kalenda-slot-list">
                <Skeleton className="kalenda-slot-skeleton" />
                <Skeleton className="kalenda-slot-skeleton" />
                <Skeleton className="kalenda-slot-skeleton" />
              </div>
            </div>
          ) : null}

          {step === "pick" ? (
            <div className="kalenda-booking-pick">
              <div className="kalenda-booking-cal-col">
                <h2
                  ref={pickDateTitleRef}
                  tabIndex={-1}
                  className="kalenda-booking-panel-title kalenda-booking-step-focus"
                >
                  {selectedDay ? "Datum" : "Datum wählen"}
                </h2>
                {slots === null && !error ? (
                  <div
                    className="kalenda-cal-skeleton"
                    aria-busy="true"
                    aria-label="Kalender wird geladen"
                  >
                    {Array.from({ length: 35 }, (_, i) => (
                      <span key={i} className="kalenda-cal-skeleton-day" />
                    ))}
                  </div>
                ) : null}
                {error && !selectedDay ? (
                  <Alert role="alert" className="kalenda-stack-sm kalenda-cal-error">
                    <p>{error}</p>
                    <Button type="button" variant="primary" onClick={() => void load()}>
                      Erneut versuchen
                    </Button>
                  </Alert>
                ) : null}
                {slots && slots.length === 0 && !error ? (
                  <p className="kalenda-cal-empty" role="status">
                    Im angezeigten Zeitraum sind keine freien Termine verfügbar.
                  </p>
                ) : null}

                {slots !== null && !error ? (
                  <MonthCalendar
                    viewDay={viewDay}
                    selectedDay={selectedDay}
                    todayDay={todayIsoDay(tz)}
                    availableDays={availableDays}
                    emptyLabel={
                      nextFreeDay
                        ? `In diesem Monat keine freien Tage. Nächster freier Tag: ${formatDayChip(nextFreeDay, tz).weekday}, ${formatDayChip(nextFreeDay, tz).date}.`
                        : "In diesem Monat keine freien Tage."
                    }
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

              <div
                className="kalenda-booking-slots-col"
                {...(!selectedDay ? { inert: true } : {})}
              >
                {selectedDay ? (
                  <>
                    <div className="kalenda-row" style={{ justifyContent: "space-between" }}>
                      <div className="kalenda-stack-sm">
                        <h2
                          ref={pickTimeTitleRef}
                          tabIndex={-1}
                          className="kalenda-booking-panel-title kalenda-booking-step-focus"
                        >
                          Uhrzeit wählen
                        </h2>
                        <p className="kalenda-muted">
                          {formatDayChip(selectedDay, tz).weekday},{" "}
                          {formatDayChip(selectedDay, tz).date}
                        </p>
                      </div>
                      <Button
                        type="button"
                        onClick={() => {
                          setSelectedDay(null);
                          setSelected(null);
                          onSearchChange?.({ day: undefined, slot: undefined, step: "pick" });
                        }}
                      >
                        Zurück
                      </Button>
                    </div>
                    {slots === null && !error ? (
                      <div
                        className="kalenda-slot-list"
                        aria-busy="true"
                        aria-label="Uhrzeiten werden geladen"
                      >
                        <Skeleton className="kalenda-slot-skeleton" />
                        <Skeleton className="kalenda-slot-skeleton" />
                        <Skeleton className="kalenda-slot-skeleton" />
                      </div>
                    ) : error ? (
                      <Alert role="alert" className="kalenda-stack-sm">
                        <p>{error}</p>
                        <Button type="button" variant="primary" onClick={() => void load()}>
                          Erneut versuchen
                        </Button>
                      </Alert>
                    ) : daySlots.length === 0 ? (
                      <div className="kalenda-stack-sm" role="status">
                        <p className="kalenda-cal-empty">An diesem Tag keine freien Zeiten.</p>
                        {suggestedDay ? (
                          <Button
                            type="button"
                            variant="primary"
                            onClick={() => {
                              setSelectedDay(suggestedDay);
                              setSelected(null);
                              onSearchChange?.({
                                day: suggestedDay,
                                slot: undefined,
                                step: "pick",
                                token: undefined,
                              });
                            }}
                          >
                            Nächsten freien Tag anzeigen (
                            {formatDayChip(suggestedDay, tz).weekday},{" "}
                            {formatDayChip(suggestedDay, tz).date})
                          </Button>
                        ) : null}
                      </div>
                    ) : (
                      <div className="kalenda-slot-list" role="listbox" aria-label="Uhrzeiten">
                        {daySlots.map((s) => {
                          const blocked =
                            "blockedByCalendar" in s &&
                            Boolean((s as SlotWithConflict).blockedByCalendar);
                          return (
                            <Button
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
                                setSlotStale(null);
                                onSearchChange?.({
                                  day: selectedDay ?? undefined,
                                  slot: s.start,
                                  step: "pick",
                                  token: undefined,
                                });
                              }}
                            >
                              {formatTime(s.start, tz)}
                              {blocked ? (
                                <span className="kalenda-slot-blocked-hint">Kalender</span>
                              ) : null}
                            </Button>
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
              formId="kalenda-booking-form"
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
                toast.success("Termin gebucht", { description: "Weiter zur Bestätigung." });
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
      {!embed && step !== "done" ? (
        <div className="kalenda-booking-sticky" role="region" aria-label="Nächster Schritt">
          {step === "pick" && selected ? (
            <>
              <p className="kalenda-booking-sticky-label">
                {formatTime(selected.start, tz)} · {formatDayChip(selectedDay!, tz).date}
              </p>
              <Button type="button" onClick={goToForm}>
                Weiter zu Angaben
              </Button>
            </>
          ) : step === "pick" && selectedDay && !selected ? (
            <p className="kalenda-booking-sticky-hint">Uhrzeit wählen</p>
          ) : step === "form" ? (
            <Button type="submit" form="kalenda-booking-form" variant="primary">
              Termin buchen
            </Button>
          ) : null}
        </div>
      ) : null}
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
  chrome,
  branding,
  durationMinutes,
  location,
  followUpSlug,
  followUpTitle,
  followUpDuration,
  followUpPrice,
}: {
  booking: Booking | null;
  paid: boolean;
  source: BookingSource | null;
  tz: string;
  eventSlug: string;
  eventTitle?: string;
  chrome: GuestChrome;
  branding: Branding;
  durationMinutes?: number;
  location?: string | null;
  followUpSlug?: string;
  followUpTitle?: string;
  followUpDuration?: number | null;
  followUpPrice?: number | null;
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

  const icsToken = booking.public_token ?? booking.cancel_token;
  const calTitle = eventTitle ?? "Termin";
  const googleUrl = googleCalendarUrl({
    title: calTitle,
    startIso: booking.start,
    endIso: booking.end,
    details: `Gebucht über ${branding.name}`,
    location: booking.video_url ?? location ?? "",
  });

  return (
    <main className="kalenda kalenda-page kalenda-page-booking">
      <BrandChrome chrome={chrome}>
      <div className="kalenda-confirm">
        <Card className="kalenda-success kalenda-stack">
          <CardContent className="kalenda-stack">
          {chrome.logoUrl ? (
            <img src={chrome.logoUrl} alt="" className="kalenda-brand-logo" />
          ) : null}
          <p className="kalenda-muted">{chrome.name}</p>
          <h1 className="kalenda-title" id="kalenda-confirm-title" tabIndex={-1}>
            {title}
          </h1>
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
          <div className="kalenda-row kalenda-confirm-actions">
            <a className="kalenda-btn kalenda-btn-secondary" href={icsDownloadUrl(icsToken)} download>
              In Kalender eintragen
            </a>
            <a
              className="kalenda-text-link"
              href={googleUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              Google Kalender
            </a>
          </div>
          {shouldShowConfirmationSent(eventSlug) ? (
            <p className="kalenda-status kalenda-status-ok" role="status">
              Bestätigung per E-Mail ist unterwegs.
            </p>
          ) : null}
          {booking.video_url ? (
            <p className="kalenda-body">
              Video-Call:{" "}
              <a href={booking.video_url}>{booking.video_url}</a>
            </p>
          ) : null}
          <FollowUpOffer
            slug={followUpSlug}
            title={followUpTitle}
            durationMinutes={followUpDuration}
            priceCents={followUpPrice}
          />
          <p className="kalenda-muted">
            Absagen oder umbuchen geht über{" "}
            <Link to="/t/$token" params={{ token: booking.cancel_token }}>
              Termin verwalten
            </Link>
            .
          </p>
          {source === "fixture" ? (
            <p className="kalenda-muted">Demo-Buchung — nicht im echten Kalender gespeichert.</p>
          ) : null}
          </CardContent>
        </Card>
      </div>
      </BrandChrome>
    </main>
  );
}
