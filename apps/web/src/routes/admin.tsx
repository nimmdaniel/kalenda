import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";

import { AnalyticsPanel } from "../admin/AnalyticsPanel";
import { BookingsPanel } from "../admin/BookingsPanel";
import { EventTypesPanel } from "../admin/EventTypesPanel";
import { LoginForm } from "../admin/LoginForm";
import { TrainersPanel } from "../admin/TrainersPanel";
import { clearToken, getStoredToken, storeToken } from "../admin/api";

export const Route = createFileRoute("/admin")({
  component: AdminPage,
});

type Tab = "eventtypes" | "bookings" | "analytics" | "trainers";

function AdminPage() {
  const [token, setToken] = useState<string | null>(getStoredToken);
  const [tab, setTab] = useState<Tab>("eventtypes");

  if (!token) {
    return (
      <main className="kalenda kalenda-page" style={{ maxWidth: "24rem", justifyContent: "center" }}>
        <header className="kalenda-stack-sm">
          <h1 className="kalenda-display">kalenda Admin</h1>
          <p className="kalenda-muted">Token aus der Server-Umgebung (ADMIN_TOKEN).</p>
        </header>
        <LoginForm
          onLogin={(t) => {
            storeToken(t);
            setToken(t);
          }}
        />
      </main>
    );
  }

  function logout() {
    clearToken();
    setToken(null);
  }

  return (
    <main className="kalenda kalenda-page" style={{ maxWidth: "48rem" }}>
      <header className="kalenda-row" style={{ justifyContent: "space-between" }}>
        <h1 className="kalenda-display">kalenda Admin</h1>
        <button type="button" className="kalenda-btn kalenda-btn-secondary" onClick={logout}>
          Abmelden
        </button>
      </header>

      <nav className="kalenda-row" aria-label="Admin-Bereiche">
        {(
          [
            ["eventtypes", "Event-Typen"],
            ["bookings", "Buchungen"],
            ["analytics", "Analytics"],
            ["trainers", "Trainer"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            className={
              tab === key ? "kalenda-btn kalenda-btn-primary" : "kalenda-btn kalenda-btn-secondary"
            }
            aria-pressed={tab === key}
            onClick={() => setTab(key)}
          >
            {label}
          </button>
        ))}
      </nav>

      {tab === "eventtypes" ? (
        <EventTypesPanel token={token} onUnauthorized={logout} />
      ) : tab === "bookings" ? (
        <BookingsPanel token={token} onUnauthorized={logout} />
      ) : tab === "analytics" ? (
        <AnalyticsPanel token={token} onUnauthorized={logout} />
      ) : (
        <TrainersPanel token={token} onUnauthorized={logout} />
      )}
    </main>
  );
}
