import { Link, createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/app/settings/")({
  component: SettingsIndex,
});

function SettingsIndex() {
  return (
    <div className="kalenda-stack">
      <div className="kalenda-panel kalenda-stack-sm">
        <h2 className="kalenda-title">Profil</h2>
        <p className="kalenda-muted">Name und E-Mail der Session bearbeiten.</p>
        <Link to="/app/settings/profile" className="kalenda-btn kalenda-btn-secondary">
          Profil öffnen
        </Link>
      </div>
      <div className="kalenda-panel kalenda-stack-sm">
        <h2 className="kalenda-title">Marke / Whitelabel</h2>
        <p className="kalenda-body">
          Logo, Farben, Schrift, Confirmation-Texte, Custom CSS/HTML, „Powered by“ — Live-Vorschau
          inklusive.
        </p>
        <Link to="/app/settings/branding" className="kalenda-btn kalenda-btn-primary">
          Marke anpassen
        </Link>
      </div>
      <div className="kalenda-panel kalenda-stack-sm">
        <h2 className="kalenda-title">Calendar Connections</h2>
        <p className="kalenda-body">
          Google, Outlook oder CalDAV/Nextcloud verbinden — Belegung blockiert Doppelbuchungen
          (Mock/Stub bis echte Sync-API).
        </p>
        <Link to="/app/settings/calendars" className="kalenda-btn kalenda-btn-primary">
          Kalender verwalten
        </Link>
      </div>
      <div className="kalenda-panel kalenda-stack-sm">
        <h2 className="kalenda-title">Team / Nutzer</h2>
        <p className="kalenda-body">
          Multi-User Light: Admins laden Hosts ein — getrennte Event Types und Buchungen, ohne
          Seat-Preise.
        </p>
        <Link to="/app/team" className="kalenda-btn kalenda-btn-primary">
          Team öffnen
        </Link>
      </div>
      <div className="kalenda-panel kalenda-stack-sm">
        <h2 className="kalenda-title">E-Mail & Notifications</h2>
        <p className="kalenda-body">
          Bestätigung, Reminder, Storno — Templates mit Vorschau. Produktivversand per SMTP auf dem
          API-Server (SMTP_HOST, SMTP_FROM in .env.example); ohne SMTP bleibt Mock-Versand.
        </p>
        <Link to="/app/settings/notifications" className="kalenda-btn kalenda-btn-primary">
          Notifications öffnen
        </Link>
      </div>
      <div className="kalenda-panel-muted kalenda-stack-sm">
        <h2 className="kalenda-title">Sicherheit</h2>

        <p className="kalenda-muted">
          Passwort ändern und 2FA — bewusst leer bis echte Auth-API.
        </p>
      </div>
    </div>
  );
}
