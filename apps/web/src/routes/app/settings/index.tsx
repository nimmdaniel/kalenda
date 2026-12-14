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
      <div className="kalenda-panel-muted kalenda-stack-sm">
        <h2 className="kalenda-title">Marke / Whitelabel</h2>
        <p className="kalenda-body">
          Akzent und Anzeigename liegen vorerst im Legacy-Admin unter{" "}
          <Link to="/admin">/admin</Link> (Marke-Tab). Foundation hält die Shell getrennt von
          Whitelabel-Persistenz.
        </p>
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
