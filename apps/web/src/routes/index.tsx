import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import { env } from "../env";

type EventTypePublic = {
  slug: string;
  title: string;
  description: string;
  duration_minutes: number;
  price_cents?: number | null;
};

async function api<T>(path: string): Promise<T> {
  const res = await fetch(`${env.VITE_API_URL.replace(/\/+$/u, "")}/api/booking${path}`);
  if (!res.ok) throw new Error(`Request failed (${res.status})`);
  return res.json() as Promise<T>;
}

/** kalenda landing: lists the active event types, each linking to its booking page `/b/<slug>`. */
export const Route = createFileRoute("/")({
  component: LandingPage,
});

function LandingPage() {
  const [items, setItems] = useState<EventTypePublic[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<EventTypePublic[]>("/eventtypes")
      .then(setItems)
      .catch((e) => setError(e instanceof Error ? e.message : String(e)));
  }, []);

  return (
    <main className="mx-auto flex min-h-full max-w-3xl flex-col gap-8 p-8">
      <header className="flex flex-col gap-2">
        <p className="text-sm font-medium tracking-wide text-teal-700 uppercase">kalenda</p>
        <h1 className="text-3xl font-semibold">Termin buchen</h1>
        <p className="text-gray-600">Wähle einen Termin-Typ und such dir einen freien Slot aus.</p>
      </header>
      {error && <p className="text-sm text-red-600">{error}</p>}
      {items === null ? (
        !error && <p className="text-sm">Lade…</p>
      ) : items.length === 0 ? (
        <p className="text-sm">Aktuell sind keine Termintypen verfügbar.</p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {items.map((et) => (
            <Link
              key={et.slug}
              to="/b/$slug"
              params={{ slug: et.slug }}
              className="flex flex-col gap-2 rounded-xl border p-5 transition-colors hover:border-teal-600 hover:bg-teal-50"
            >
              <h2 className="text-lg font-semibold">{et.title}</h2>
              {et.description && <p className="text-sm text-gray-600">{et.description}</p>}
              <p className="mt-auto text-sm text-gray-500">
                {et.duration_minutes} min
                {et.price_cents ? ` · ${(et.price_cents / 100).toFixed(2)} €` : " · kostenlos"}
              </p>
            </Link>
          ))}
        </div>
      )}
    </main>
  );
}
