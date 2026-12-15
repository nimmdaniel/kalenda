import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

import { attributionToAnswers, captureAttribution } from "./attribution";
import { loadFormDraft, saveFormDraft } from "./formDraft";
import { bookingGuestSchema, validateGuestForm } from "./bookingFormSchema";
import { createBooking } from "./data";
import { formatDateTime, formatDuration, formatPrice, formatTimezoneLabelShort } from "./format";
import { PRIVACY_CHECKBOX_LABEL, privacyPolicyUrl } from "./privacy";
import type { BookingSource, EventTypePublic, IntakeField, Slot } from "./types";
import { BookingApiError } from "./types";

type Props = {
  formId?: string;
  slug: string;
  eventType: EventTypePublic;
  selected: Slot;
  tz: string;
  source: BookingSource | null;
  locationLabel: string | null;
  intakeFields: IntakeField[];
  onChangeTime: () => void;
  onConflict: () => void;
  onBooked: (token: string, checkoutUrl?: string | null) => void;
};

export function BookingInviteeForm({
  formId = "kalenda-booking-form",
  slug,
  eventType,
  selected,
  tz,
  source,
  locationLabel,
  intakeFields,
  onChangeTime,
  onConflict,
  onBooked,
}: Props) {
  const phoneRequired = Boolean(eventType.collect_guest_phone);
  const [guestName, setGuestName] = useState("");
  const [guestEmail, setGuestEmail] = useState("");
  const [guestPhone, setGuestPhone] = useState("");
  const [guestNote, setGuestNote] = useState("");
  const [privacyAccepted, setPrivacyAccepted] = useState(false);
  const [honeypot, setHoneypot] = useState("");
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const draft = loadFormDraft(slug);
    if (!draft) return;
    setGuestName(draft.guestName);
    setGuestEmail(draft.guestEmail);
    setGuestPhone(draft.guestPhone);
    setGuestNote(draft.notes);
    setPrivacyAccepted(draft.privacyAccepted);
    setAnswers(draft.answers);
  }, [slug]);

  useEffect(() => {
    saveFormDraft(slug, {
      guestName,
      guestEmail,
      guestPhone,
      notes: guestNote,
      answers,
      privacyAccepted,
    });
  }, [slug, guestName, guestEmail, guestPhone, guestNote, answers, privacyAccepted]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    setFieldErrors({});

    const values = {
      guest_name: guestName,
      guest_email: guestEmail,
      guest_phone: guestPhone,
      guest_note: guestNote,
      privacy_accepted: privacyAccepted,
      website: honeypot,
    };
    const check = validateGuestForm(values, { phoneRequired });
    if (!check.ok) {
      setFieldErrors(check.fieldErrors);
      return;
    }

    setSubmitting(true);
    try {
      const attr = attributionToAnswers(captureAttribution());
      const created = await createBooking(
        {
          event_type_slug: slug,
          start: selected.start,
          guest_name: guestName.trim(),
          guest_email: guestEmail.trim(),
          guest_phone: guestPhone.trim() || undefined,
          notes: guestNote.trim(),
          tz,
          answers: { ...attr, ...answers },
          privacy_accepted: true,
          website: honeypot,
        },
        eventType.duration_minutes,
        source === "fixture",
      );
      const token = created.data.public_token ?? created.data.cancel_token;
      onBooked(token, created.data.checkout_url);
    } catch (err) {
      if (err instanceof BookingApiError) {
        if (err.status === 409) {
          setFormError(err.message);
          onConflict();
          return;
        }
        if (err.fieldErrors) {
          setFieldErrors(err.fieldErrors);
          return;
        }
        setFormError(err.message);
        return;
      }
      setFormError(err instanceof Error ? err.message : String(err));
    } finally {
      setSubmitting(false);
    }
  }

  // Touch schema once so bundlers keep it (shared contract with API).
  void bookingGuestSchema({ phoneRequired });

  const privacyUrl = privacyPolicyUrl();

  return (
    <form
      id={formId}
      className="kalenda-stack kalenda-invitee kalenda-invitee-form"
      onSubmit={submit}
      noValidate
    >
      <h2
        id="kalenda-booking-form-heading"
        tabIndex={-1}
        className="kalenda-booking-panel-title kalenda-booking-step-focus"
      >
        Deine Angaben
      </h2>

      <Card className="kalenda-booking-summary-card kalenda-stack-sm">
        <p className="kalenda-headline">{eventType.title}</p>
        <p className="kalenda-body">
          {formatDateTime(selected.start, tz)} Uhr · {formatTimezoneLabelShort(tz)}
        </p>
        <p className="kalenda-muted">
          {formatDuration(eventType.duration_minutes)}
          {formatPrice(eventType.price_cents) ? ` · ${formatPrice(eventType.price_cents)}` : ""}
          {locationLabel ? ` · ${locationLabel}` : ""}
        </p>
        <Button type="button" onClick={onChangeTime}>
          Ändern
        </Button>
      </Card>

      {formError ? (
        <p className="kalenda-error" role="alert">
          {formError}
          {formError.includes("erneut") ? null : (
            <>
              {" "}
              <Button type="submit" className="kalenda-link-btn">
                Erneut versuchen
              </Button>
            </>
          )}
        </p>
      ) : null}

      <MotionHiddenHoneypot value={honeypot} onChange={setHoneypot} />

      <div className="kalenda-field">
        <Label htmlFor="guest-name">Name</Label>
        <Input
          id="guest-name"
          required
          autoComplete="name"
          aria-invalid={Boolean(fieldErrors.guest_name)}
          value={guestName}
          onChange={(e) => setGuestName(e.target.value)}
        />
        {fieldErrors.guest_name ? (
          <p className="kalenda-field-error" role="alert">
            {fieldErrors.guest_name}
          </p>
        ) : null}
      </div>

      <div className="kalenda-field">
        <Label htmlFor="guest-email">E-Mail</Label>
        <Input
          id="guest-email"
          type="email"
          required
          autoComplete="email"
          inputMode="email"
          aria-invalid={Boolean(fieldErrors.guest_email)}
          value={guestEmail}
          onChange={(e) => setGuestEmail(e.target.value)}
        />
        {fieldErrors.guest_email ? (
          <p className="kalenda-field-error" role="alert">
            {fieldErrors.guest_email}
          </p>
        ) : null}
      </div>

      {phoneRequired ? (
        <div className="kalenda-field">
          <Label htmlFor="guest-phone">Telefon</Label>
          <Input
            id="guest-phone"
            type="tel"
            autoComplete="tel"
            inputMode="tel"
            aria-invalid={Boolean(fieldErrors.guest_phone)}
            value={guestPhone}
            onChange={(e) => setGuestPhone(e.target.value)}
          />
          {fieldErrors.guest_phone ? (
            <p className="kalenda-field-error" role="alert">
              {fieldErrors.guest_phone}
            </p>
          ) : null}
        </div>
      ) : null}

      <div className="kalenda-field">
        <Label htmlFor="guest-note">Notiz an den Host (optional)</Label>
        <Textarea
          id="guest-note"
          value={guestNote}
          onChange={(e) => setGuestNote(e.target.value)}
          aria-invalid={Boolean(fieldErrors.guest_note)}
        />
        {fieldErrors.guest_note ? (
          <p className="kalenda-field-error" role="alert">
            {fieldErrors.guest_note}
          </p>
        ) : null}
      </div>

      {intakeFields.map((f) => (
        <div className="kalenda-field" key={f.key}>
          <Label htmlFor={`intake-${f.key}`}>
            {f.label}
            {f.required ? " *" : ""}
          </Label>
          {f.type === "textarea" ? (
            <Textarea
              id={`intake-${f.key}`}
              required={f.required}
              aria-invalid={Boolean(fieldErrors[f.key])}
              value={answers[f.key] ?? ""}
              onChange={(e) => setAnswers({ ...answers, [f.key]: e.target.value })}
            />
          ) : f.type === "select" ? (
            <select
              id={`intake-${f.key}`}
              className="kalenda-select"
              required={f.required}
              aria-invalid={Boolean(fieldErrors[f.key])}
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
            <Input
              id={`intake-${f.key}`}
              required={f.required}
              aria-invalid={Boolean(fieldErrors[f.key])}
              inputMode={f.key.includes("phone") || f.key.includes("tel") ? "tel" : undefined}
              autoComplete={f.key.includes("phone") || f.key.includes("tel") ? "tel" : undefined}
              value={answers[f.key] ?? ""}
              onChange={(e) => setAnswers({ ...answers, [f.key]: e.target.value })}
            />
          )}
          {fieldErrors[f.key] ? (
            <p className="kalenda-field-error" role="alert">
              {fieldErrors[f.key]}
            </p>
          ) : null}
        </div>
      ))}

      <div className="kalenda-field">
        <select
          id="guest-timezone"
          name="guest-timezone"
          defaultValue={tz}
          className="kalenda-visually-hidden"
          tabIndex={-1}
          aria-hidden
          autoComplete="off"
        >
          <option value={tz}>{tz}</option>
        </select>
        <div className="kalenda-row" style={{ alignItems: "flex-start", gap: "var(--space-3)" }}>
          <Checkbox
            id="privacy"
            checked={privacyAccepted}
            onCheckedChange={(v) => setPrivacyAccepted(v === true)}
            aria-invalid={Boolean(fieldErrors.privacy_accepted)}
          />
          <Label htmlFor="privacy" className="kalenda-privacy-note">
            {PRIVACY_CHECKBOX_LABEL}{" "}
            <a href={privacyUrl} target="_blank" rel="noopener noreferrer">
              Datenschutzerklärung
            </a>
          </Label>
        </div>
        {fieldErrors.privacy_accepted ? (
          <p className="kalenda-field-error" role="alert">
            {fieldErrors.privacy_accepted}
          </p>
        ) : null}
      </div>

      <Button type="submit" variant="primary" className="kalenda-invitee-submit" disabled={submitting}>
        {submitting ? "Wird gebucht …" : "Termin buchen"}
      </Button>
    </form>
  );
}

function MotionHiddenHoneypot({
  value,
  onChange,
}: {
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div className="kalenda-visually-hidden" aria-hidden>
      <label htmlFor="website">Website</label>
      <input
        id="website"
        name="website"
        tabIndex={-1}
        autoComplete="off"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}