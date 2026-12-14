import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import { applyBranding, loadBranding } from "../admin/branding";
import { listEventTypes } from "./data";
import { formatDuration, formatPrice } from "./format";
import type { BookingSource, EventTypePublic } from "./types";

export function EventList() {
  const [items, setItems] = useState<EventTypePublic[] | null>(null);
  const [source, setSource] = useState<BookingSource | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [brandName, setBrandName] = useState("kalenda");

  useEffect(() => {
    const branding = loadBranding();
    applyBranding(branding);
    setBrandName(branding.name);
    listEventTypes()
      .then((r) => {
        setItems(r.data);
        setSource(r.source);
      })
      .catch((e) => setError(e instanceof Error ? e.message : String(e)));
  }, []);

  return (
    <main className="kalenda kalenda-page">
      <header className="kalenda-stack-sm">
        <h1 className="kalenda-display">{brandName}</h1>
        <p className="kalenda-body">Wähle einen Termin-Typ und such dir einen freien Slot.</p>
        <p className="kalenda-muted">
          <Link to="/login">App anmelden</Link>
          {" · "}
          <Link to="/app">Dashboard</Link>
        </p>
        {source === "fixture" ? (
          <p className="kalenda-muted">Demo-Daten — Backend nicht erreichbar oder leer.</p>
        ) : null}
      </header>

      {error ? <p className="kalenda-error" role="alert">{error}</p> : null}

      {items === null && !error ? <p className="kalenda-muted">Lade …</p> : null}

      {items && items.length === 0 ? (
        <p className="kalenda-body">Aktuell sind keine Termintypen verfügbar.</p>
      ) : null}

      {items && items.length > 0 ? (
        <div className="kalenda-event-grid">
          {items.map((et) => (
            <Link
              key={et.slug}
              to="/b/$slug"
              params={{ slug: et.slug }}
              className="kalenda-event-link"
            >
              <h2 className="kalenda-title">{et.title}</h2>
              {et.description ? <p className="kalenda-muted">{et.description}</p> : null}
              <p className="kalenda-meta">
                {formatDuration(et.duration_minutes)} · {formatPrice(et.price_cents)}
              </p>
            </Link>
          ))}
        </div>
      ) : null}
    </main>
  );
}
