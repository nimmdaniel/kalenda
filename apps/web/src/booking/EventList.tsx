import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import { applyBranding, loadBranding, type Branding } from "../admin/branding";
import { BrandChrome } from "../app/branding/BrandChrome";
import {
  getEventTypeMeta,
  LOCATION_LABELS,
} from "../app/event-types/meta";
import { getSession } from "../auth/session";
import { listEventTypes } from "./data";
import { formatDuration, formatPrice } from "./format";
import type { BookingSource, EventTypePublic } from "./types";

export function EventList() {
  const [items, setItems] = useState<EventTypePublic[] | null>(null);
  const [source, setSource] = useState<BookingSource | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [branding, setBranding] = useState<Branding>(() => loadBranding());
  const [hostSession, setHostSession] = useState(false);

  useEffect(() => {
    const b = loadBranding();
    applyBranding(b);
    setBranding(b);
    setHostSession(Boolean(getSession()));
    listEventTypes()
      .then((r) => {
        setItems(r.data);
        setSource(r.source);
      })
      .catch((e) => setError(e instanceof Error ? e.message : String(e)));
  }, []);

  const initial = branding.name.trim().charAt(0).toUpperCase() || "K";

  return (
    <main className="kalenda kalenda-page kalenda-page-catalog">
      <BrandChrome branding={branding}>
        <header className="kalenda-catalog-hero">
          <div className="kalenda-catalog-identity">
            {branding.logoDataUrl ? (
              <img
                src={branding.logoDataUrl}
                alt=""
                className="kalenda-catalog-logo"
              />
            ) : (
              <span
                className="kalenda-catalog-avatar"
                style={{ background: branding.primary }}
                aria-hidden="true"
              >
                {initial}
              </span>
            )}
            <div className="kalenda-catalog-identity-text">
              <p className="kalenda-catalog-eyebrow">Termin buchen</p>
              <h1 className="kalenda-catalog-title">{branding.name}</h1>
            </div>
          </div>
          <p className="kalenda-catalog-lede">
            Wähle einen Termin. Danach Datum, Uhrzeit und deine Angaben — Schritt für Schritt.
          </p>
          {source === "fixture" ? (
            <p className="kalenda-catalog-demo">
              Demo-Daten — Backend nicht erreichbar oder leer.
            </p>
          ) : null}
        </header>

        {error ? (
          <p className="kalenda-error" role="alert">
            {error}
          </p>
        ) : null}

        {items === null && !error ? (
          <div className="kalenda-catalog-loading" aria-busy="true">
            <p className="kalenda-catalog-loading-label">Termine werden geladen …</p>
            <div className="kalenda-catalog-skeleton" aria-hidden="true" />
            <div className="kalenda-catalog-skeleton" aria-hidden="true" />
          </div>
        ) : null}

        {items && items.length === 0 ? (
          <div className="kalenda-catalog-empty" role="status">
            <h2 className="kalenda-headline">Noch keine Termine</h2>
            <p className="kalenda-body">
              Dieser Host hat aktuell keine buchbaren Event-Typen veröffentlicht.
            </p>
            {hostSession ? (
              <Link to="/app/event-types" className="kalenda-btn kalenda-btn-primary">
                Event-Typen anlegen
              </Link>
            ) : null}
          </div>
        ) : null}

        {items && items.length > 0 ? (
          <section className="kalenda-catalog-section" aria-label="Verfügbare Termine">
            <h2 className="kalenda-catalog-section-title">
              {items.length === 1 ? "Verfügbarer Termin" : "Verfügbare Termine"}
            </h2>
            <div
              className={
                items.length === 1
                  ? "kalenda-event-grid kalenda-event-grid-solo"
                  : "kalenda-event-grid"
              }
            >
              {items.map((et) => (
                <EventTypeCard key={et.slug} et={et} />
              ))}
            </div>
          </section>
        ) : null}

        {hostSession ? (
          <p className="kalenda-catalog-host-links">
            <Link to="/app">Dashboard</Link>
            <span aria-hidden="true"> · </span>
            <Link to="/login">Konto</Link>
          </p>
        ) : null}
      </BrandChrome>
    </main>
  );
}

function EventTypeCard({ et }: { et: EventTypePublic }) {
  const meta = getEventTypeMeta(et.slug);
  const location =
    et.location?.trim() || LOCATION_LABELS[meta.location_type] || null;

  return (
    <Link
      to="/b/$slug"
      params={{ slug: et.slug }}
      className="kalenda-event-card"
    >
      <span
        className="kalenda-event-card-accent"
        style={{ background: meta.color || "var(--color-accent)" }}
        aria-hidden="true"
      />
      <div className="kalenda-event-card-body">
        <h3 className="kalenda-event-card-title">{et.title}</h3>
        {et.description ? (
          <p className="kalenda-event-card-desc">{et.description}</p>
        ) : null}
        <ul className="kalenda-event-card-meta">
          <li>{formatDuration(et.duration_minutes)}</li>
          <li>{formatPrice(et.price_cents)}</li>
          {location ? <li>{location}</li> : null}
        </ul>
        <span className="kalenda-event-card-cta">Weiter</span>
      </div>
    </Link>
  );
}
