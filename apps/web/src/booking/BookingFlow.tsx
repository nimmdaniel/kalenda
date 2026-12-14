import { Link } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState } from "react";

import {
  applyBranding,
  formatConfirmDescription,
  loadBranding,
  type Branding,
} from "../admin/branding";
import { BrandChrome } from "../app/branding/BrandChrome";
import {
  annotateSlotsWithConflicts,
  conflictBannerText,
  type SlotWithConflict,
} from "../app/connections/conflictStub";
import { loadConnections } from "../app/connections/store";
import { shouldShowConfirmationSent } from "../app/notifications/bookingNotifications";
import { getEventTypeMeta, LOCATION_LABELS } from "../app/event-types/meta";
import {
  attributionToAnswers,
  captureAttribution,
  hasTrackingConsent,
  setTrackingConsent,
} from "./attribution";
import { monthStart, parseIsoDay, todayIsoDay } from "./calendar";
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
import { hostInitials } from "./hostDisplay";
import { MonthCalendar } from "./MonthCalendar";
import { TimezoneSelect } from "./TimezoneSelect";
import type { Booking, BookingSource, EventTypePublic, Slot } from "./types";



type Step = "pick" | "form" | "done";

type Props = {
  slug: string;
  paidQuery?: string;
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
  embed = false,
  hideHeader = false,
  theme = "auto",
  primaryOverride,
}: Props) {
  const detectedTz = useMemo(() => guestTimeZone(), []);
  const [tz, setTz] = useState(detectedTz);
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
  const [guestName, setGuestName] = useState("");
  const [guestEmail, setGuestEmail] = useState("");
  const [notes, setNotes] = useState("");
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [booking, setBooking] = useState<Booking | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [trackingConsent, setTrackingConsentState] = useState(false);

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
    setTrackingConsentState(hasTrackingConsent());
    captureAttribution();
    return () => {
      document.documentElement.setAttribute("data-theme", "light");
    };
  }, [primaryOverride, theme, embed]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    // Reset selection when timezone changes — slots regroup.
    setSelectedDay(null);
    setSelected(null);
    setStep("pick");
    const today = todayIsoDay(tz);
    const { year, monthIndex } = parseIsoDay(today);
    setViewDay(monthStart(year, monthIndex));
  }, [tz]);

  const byDay = useMemo(
    () => (slots ? groupSlotsByDay(slots, tz) : []),
    [slots, tz],
  );

  const availableDays = useMemo(() => new Set(byDay.map((d) => d.day)), [byDay]);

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

  const chromeBranding: Branding = hideHeader
    ? {
        ...branding,
        headerHtml: "",
        footerHtml: "",
        showPoweredBy: embed ? false : branding.showPoweredBy,
      }
    : branding;

  if (booking || step === "done") {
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
              data-done={Boolean(selectedDay) || step === "form" ? "true" : undefined}
            >
              <span className="kalenda-booking-step-num">1</span>
              Datum
            </li>
            <li
              data-current={Boolean(selectedDay) && step === "pick" ? "true" : undefined}
              data-done={step === "form" ? "true" : undefined}
            >
              <span className="kalenda-booking-step-num">2</span>
              Zeit
            </li>
            <li data-current={step === "form" ? "true" : undefined}>
              <span className="kalenda-booking-step-num">3</span>
              Angaben
            </li>
          </ol>


          {error ? (
            <p className="kalenda-error" role="alert">
              {error}
            </p>
          ) : null}

          {conflictHint ? (
            <p className="kalenda-conflict-banner" role="status">
              {conflictHint} Blockierte Zeiten sind durchgestrichen.
            </p>
          ) : null}

          {slots === null && !error ? (
            <div className="kalenda-booking-loading" aria-busy="true">
              <p className="kalenda-booking-demo">Lade freie Termine …</p>
              <div className="kalenda-catalog-skeleton" aria-hidden="true" />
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

          {step === "form" && selected ? (
            <form className="kalenda-stack kalenda-invitee" onSubmit={submit}>
              <div className="kalenda-row" style={{ justifyContent: "space-between" }}>
                <div className="kalenda-stack-sm">
                  <h2 className="kalenda-booking-panel-title">Deine Angaben</h2>
                  <p className="kalenda-booking-demo">
                    {formatDateTime(selected.start, tz)} Uhr · {formatTimezoneLabelShort(tz)}
                  </p>
                </div>
                <button
                  type="button"
                  className="kalenda-btn kalenda-btn-secondary"
                  onClick={() => {
                    setStep("pick");
                    setSelected(null);
                  }}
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

              <label className="kalenda-row kalenda-consent">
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
        </section>
      </div>
      </BrandChrome>
    </main>
  );
}

function formatTimezoneLabelShort(tz: string): string {
  try {
    const parts = new Intl.DateTimeFormat("de-AT", {
      timeZone: tz,
      timeZoneName: "shortOffset",
    }).formatToParts(new Date());
    const offset = parts.find((p) => p.type === "timeZoneName")?.value ?? "";
    return offset ? `${tz} · ${offset}` : tz;
  } catch {
    return tz;
  }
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
