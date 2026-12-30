import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import { applyHostAccent } from "../branding/apply-host-accent";
import { fetchPublicHostBranding } from "../branding/api";
import { chromeFromHost, type GuestChrome } from "../branding/types";
import { BrandChrome } from "../app/branding/BrandChrome";
import { getSession } from "../auth/session";
import { listEventTypes } from "./data";
import { goToFallback } from "./fallback";
import { formatDuration, formatPrice } from "./format";
import type { BookingSource, EventTypePublic } from "./types";

export function EventList() {
  const [items, setItems] = useState<EventTypePublic[] | null>(null);
  const [source, setSource] = useState<BookingSource | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [chrome, setChrome] = useState<GuestChrome | null>(null);
  const [hostSession, setHostSession] = useState(false);

  useEffect(() => {
    setHostSession(Boolean(getSession()));
    const loadBranding = () =>
      fetchPublicHostBranding()
        .then((branding) => {
          const c = chromeFromHost(branding);
          setChrome(c);
          applyHostAccent(c.accentColor);
        })
        .catch(() => undefined); // guestChrome already provides the default.
    listEventTypes()
      .then((r) => {
        setItems(r.data);
        setSource(r.source);
        const fromList = r.data[0]?.branding;
        if (fromList) {
          const c = chromeFromHost(fromList);
          setChrome(c);
          applyHostAccent(c.accentColor);
        } else {
          void loadBranding();
        }
      })
      .catch((e) => {
        setError(e instanceof Error ? e.message : String(e));
        void loadBranding();
        void goToFallback(e);
      });
  }, []);

  const guestChrome =
    chrome ??
    chromeFromHost({
      display_name: "kalenda",
      subtitle: "",
      logo_url: "",
      accent_color: "#b8956c",
      privacy_url: "",
      imprint_url: "",
      footer_text: "",
    });
  const initial = guestChrome.name.trim().charAt(0).toUpperCase() || "K";

  return (
    <main className="kalenda kalenda-page kalenda-page-catalog">
      <BrandChrome chrome={guestChrome}>
        <header className="kalenda-catalog-hero">
          <div className="kalenda-catalog-identity">
            {guestChrome.logoUrl ? (
              <img
                src={guestChrome.logoUrl}
                alt=""
                className="kalenda-catalog-logo"
              />
            ) : (
              <span
                className="kalenda-catalog-avatar"
                style={{ background: guestChrome.accentColor }}
                aria-hidden="true"
              >
                {initial}
              </span>
            )}
            <div className="kalenda-catalog-identity-text">
              <p className="kalenda-catalog-eyebrow">Termin buchen</p>
              <h1 className="kalenda-catalog-title">{guestChrome.name}</h1>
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
  const location =
    et.location_label?.trim() || et.video_hint?.trim() || null;
  const price = formatPrice(et.price_cents);

  return (
    <Link
      to="/b/$slug"
      params={{ slug: et.slug }}
      className="kalenda-event-card"
    >
      <span
        className="kalenda-event-card-accent"
        style={{ background: "var(--color-accent)" }}
        aria-hidden="true"
      />
      <div className="kalenda-event-card-body">
        <h3 className="kalenda-event-card-title">{et.title}</h3>
        {et.description ? (
          <p className="kalenda-event-card-desc">{et.description}</p>
        ) : null}
        <ul className="kalenda-event-card-meta">
          <li>{formatDuration(et.duration_minutes)}</li>
          {price ? <li>{price}</li> : null}
          {location ? <li>{location}</li> : null}
        </ul>
        <span className="kalenda-event-card-cta">Weiter</span>
      </div>
    </Link>
  );
}
