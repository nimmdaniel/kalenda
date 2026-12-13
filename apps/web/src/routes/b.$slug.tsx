import { createFileRoute, useSearch } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import { env } from "../env";

type Slot = { start: string; end: string };
type IntakeField = { key: string; label: string; type: "text" | "textarea" | "select"; required: boolean; options?: string[] };
type EventType = { slug: string; title: string; description: string; duration_minutes: number; intake_fields: IntakeField[]; price_cents?: number | null };
type Booking = {
  id: string;
  start: string;
  end: string;
  guest_name: string;
  status: string;
  cancel_token: string;
  video_url?: string | null;
  payment_status?: string;
  checkout_url?: string | null;
};

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${env.VITE_API_URL.replace(/\/+$/u, "")}/api/booking${path}`, init);
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { detail?: string };
    throw new Error(body.detail ?? `Request failed (${res.status})`);
  }
  return res.json() as Promise<T>;
}

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

/** Guest timezone sent to the API so slots render in local time. */
const GUEST_TZ = Intl.DateTimeFormat().resolvedOptions().timeZone || "Europe/Vienna";

export const Route = createFileRoute("/b/$slug")({
  component: BookingPage,
});

function BookingPage() {
  const { slug } = Route.useParams();
  const search = useSearch({ strict: false }) as { paid?: string };
  const [slots, setSlots] = useState<Slot[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<Slot | null>(null);
  const [guestName, setGuestName] = useState("");
  const [guestEmail, setGuestEmail] = useState("");
  const [notes, setNotes] = useState("");
  const [booking, setBooking] = useState<Booking | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [eventType, setEventType] = useState<EventType | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});

  async function load() {
    setError(null);
    try {
      const end = new Date(Date.now() + 14 * 86400e3).toISOString().slice(0, 10);
      setSlots(
        await api<Slot[]>(
          `/availability?slug=${slug}&start_date=${today()}&end_date=${end}&tz=${encodeURIComponent(GUEST_TZ)}`,
        ),
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  // Live slots over WebSocket; REST load stays as fallback and after failed bookings.
  useEffect(() => {
    const base = env.VITE_API_URL.replace(/\/+$/u, "");
    const wsBase = base
      ? base.replace(/^http/i, "ws")
      : `${location.protocol === "https:" ? "wss" : "ws"}://${location.host}`;
    const ws = new WebSocket(
      `${wsBase}/api/booking/ws/availability?slug=${slug}&tz=${encodeURIComponent(GUEST_TZ)}`,
    );
    ws.onmessage = (ev) => {
      const msg = JSON.parse(ev.data) as { slots?: Slot[]; error?: string };
      if (msg.slots) setSlots(msg.slots);
      else if (msg.error) setError(msg.error);
    };
    ws.onerror = () => void load();
    return () => ws.close();
  }, [slug]);

  if (!slots && !error) {
    void load();
  }

  if (!eventType) {
    void api<EventType>(`/eventtypes/${slug}`)
      .then(setEventType)
      .catch(() => setError("Unbekannter Event-Typ"));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!selected) return;
    setSubmitting(true);
    setError(null);
    try {
      const created = await api<Booking>("/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          event_type_slug: slug,
          start: selected.start,
          guest_name: guestName,
          guest_email: guestEmail,
          notes,
          tz: GUEST_TZ,
          answers,
        }),
      });
      setBooking(created);
      // Paid booking (epic #19): hand the guest over to Stripe Checkout.
      if (created.checkout_url) {
        window.location.href = created.checkout_url;
        return;
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      void load();
    } finally {
      setSubmitting(false);
    }
  }

  const byDay = (slots ?? []).reduce<Record<string, Slot[]>>((acc, s) => {
    const day = s.start.slice(0, 10);
    (acc[day] ??= []).push(s);
    return acc;
  }, {});

  return (
    <main className="mx-auto flex min-h-full max-w-2xl flex-col gap-6 p-8">
      <h1 className="text-3xl font-semibold">{eventType ? `Termin buchen — ${eventType.title}` : `Termin buchen — ${slug}`}</h1>
      {eventType?.description && <p className="text-sm">{eventType.description}</p>}
      {eventType?.price_cents ? (
        <p className="text-sm font-medium">{(eventType.price_cents / 100).toFixed(2)} € — Zahlung nach der Buchung via Stripe</p>
      ) : null}

      {booking ? (
        <div className="rounded-lg border p-6">
          <h2 className="text-xl font-semibold">{search.paid === "1" ? "Zahlung erfolgreich — bestätigt ✅" : "Bestätigt ✅"}</h2>
          {booking.payment_status === "pending" && (
            <p className="mt-2 text-sm">Zahlung ausstehend — du wirst zur Stripe-Kasse weitergeleitet …</p>
          )}
          <p>
            {new Date(booking.start).toLocaleString("de-AT", { timeZone: GUEST_TZ })} Uhr
          </p>
          {booking.video_url && (
            <p className="mt-2 text-sm">
              Video-Call:{" "}
              <a className="break-all underline" href={booking.video_url}>
                {booking.video_url}
              </a>
            </p>
          )}
          <p className="mt-2 text-sm">
            Storno-Link (sicher aufbewahren):{" "}
            <code className="break-all">/api/booking/bookings/{booking.cancel_token}</code>
          </p>
        </div>
      ) : (
        <>
          {error && <p className="text-red-600">{error}</p>}
          {!slots && !error && <p>Lade freie Termine …</p>}
          {slots && slots.length === 0 && <p>Keine freien Termine in den nächsten 14 Tagen.</p>}
          {Object.entries(byDay).map(([day, daySlots]) => (
            <section key={day}>
              <h2 className="mb-2 font-semibold">
                {new Date(day + "T12:00:00").toLocaleDateString("de-AT", { weekday: "long", day: "numeric", month: "long" })}
              </h2>
              <div className="flex flex-wrap gap-2">
                {daySlots.map((s) => (
                  <button
                    key={s.start}
                    onClick={() => setSelected(s)}
                    className={`rounded border px-3 py-1 ${selected?.start === s.start ? "bg-black text-white" : ""}`}
                  >
                    {new Date(s.start).toLocaleTimeString("de-AT", { hour: "2-digit", minute: "2-digit", timeZone: GUEST_TZ })}
                  </button>
                ))}
              </div>
            </section>
          ))}

          {selected && (
            <form onSubmit={submit} className="flex flex-col gap-3 rounded-lg border p-6">
              <h2 className="text-xl font-semibold">
                {new Date(selected.start).toLocaleString("de-AT", { timeZone: GUEST_TZ })} Uhr
              </h2>
              <input
                required
                placeholder="Dein Name"
                value={guestName}
                onChange={(e) => setGuestName(e.target.value)}
                className="rounded border px-3 py-2"
              />
              <input
                required
                type="email"
                placeholder="E-Mail"
                value={guestEmail}
                onChange={(e) => setGuestEmail(e.target.value)}
                className="rounded border px-3 py-2"
              />
              <textarea
                placeholder="Anmerkungen (optional)"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="rounded border px-3 py-2"
              />
              {(eventType?.intake_fields ?? []).map((f) =>
                f.type === "textarea" ? (
                  <textarea
                    key={f.key}
                    required={f.required}
                    placeholder={`${f.label}${f.required ? " *" : ""}`}
                    value={answers[f.key] ?? ""}
                    onChange={(e) => setAnswers({ ...answers, [f.key]: e.target.value })}
                    className="rounded border px-3 py-2"
                  />
                ) : f.type === "select" ? (
                  <select
                    key={f.key}
                    required={f.required}
                    value={answers[f.key] ?? ""}
                    onChange={(e) => setAnswers({ ...answers, [f.key]: e.target.value })}
                    className="rounded border px-3 py-2"
                  >
                    <option value="">{f.label}{f.required ? " *" : ""}</option>
                    {(f.options ?? []).map((o) => (
                      <option key={o} value={o}>{o}</option>
                    ))}
                  </select>
                ) : (
                  <input
                    key={f.key}
                    required={f.required}
                    placeholder={`${f.label}${f.required ? " *" : ""}`}
                    value={answers[f.key] ?? ""}
                    onChange={(e) => setAnswers({ ...answers, [f.key]: e.target.value })}
                    className="rounded border px-3 py-2"
                  />
                ),
              )}
              <button
                disabled={submitting}
                className="rounded bg-black px-4 py-2 text-white disabled:opacity-50"
              >
                {submitting ? "Buche …" : "Termin fixieren"}
              </button>
            </form>
          )}
        </>
      )}
    </main>
  );
}
