import { Link, createFileRoute } from "@tanstack/react-router";
import { useState } from "react";

import { useAuth } from "../../../auth/AuthProvider";
import { AuthError } from "../../../auth/session";
import { ROLE_LABELS } from "../../../app/team/types";


export const Route = createFileRoute("/app/settings/profile")({
  component: ProfilePage,
});

function ProfilePage() {
  const { user, updateProfile } = useAuth();
  const [name, setName] = useState(user?.name ?? "");
  const [email, setEmail] = useState(user?.email ?? "");
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaved(false);
    try {
      updateProfile({ name, email });
      setSaved(true);
    } catch (err) {
      setError(err instanceof AuthError ? err.message : "Speichern fehlgeschlagen.");
    }
  }

  if (!user) {
    return (
      <div className="kalenda-panel kalenda-stack-sm">
        <p className="kalenda-title">Profil nicht geladen</p>
        <p className="kalenda-muted">Die Session hat noch keinen Namen. Melde dich erneut an.</p>
        <Link to="/login" className="kalenda-btn kalenda-btn-primary">
          Zur Anmeldung
        </Link>
      </div>
    );
  }

  return (
    <form className="kalenda-panel kalenda-stack" onSubmit={onSubmit}>
      <h2 className="kalenda-title">Profil</h2>
      {user.role ? (
        <p className="kalenda-muted">
          Rolle: <span className="kalenda-status">{ROLE_LABELS[user.role]}</span> — Multi-User Light
          aktiv. Team unter Navigation.
        </p>
      ) : null}
      {error ? (
        <p className="kalenda-error" role="alert">
          {error}
        </p>
      ) : null}
      {saved ? (
        <p className="kalenda-muted" role="status">
          Gespeichert (nur lokal in der Mock-Session).
        </p>
      ) : null}
      <div className="kalenda-field">
        <label className="kalenda-label" htmlFor="profile-name">
          Name
        </label>
        <input
          id="profile-name"
          className="kalenda-input"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
        />
      </div>
      <div className="kalenda-field">
        <label className="kalenda-label" htmlFor="profile-email">
          E-Mail
        </label>
        <input
          id="profile-email"
          className="kalenda-input"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
      </div>
      <button type="submit" className="kalenda-btn kalenda-btn-primary">
        Speichern
      </button>
    </form>
  );
}
