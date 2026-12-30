import { useState } from "react";

import { AdminApiError } from "./types";
import { verifyAdminToken } from "./api";

export function LoginForm({ onLogin }: { onLogin: (token: string) => void }) {
  const [token, setToken] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setChecking(true);
    setError(null);
    try {
      await verifyAdminToken(token.trim());
      onLogin(token.trim());
    } catch (err) {
      setError(
        err instanceof AdminApiError && err.status === 401
          ? "Token ungültig."
          : "Server nicht erreichbar. Admin braucht die laufende API.",
      );
    } finally {
      setChecking(false);
    }
  }

  return (
    <form className="kalenda-stack" onSubmit={submit}>
      <div className="kalenda-field">
        <label className="kalenda-label" htmlFor="admin-token">
          Admin-Token
        </label>
        <input
          id="admin-token"
          className="kalenda-input"
          type="password"
          autoComplete="current-password"
          value={token}
          onChange={(e) => setToken(e.target.value)}
          autoFocus
          required
        />
      </div>
      {error ? (
        <p className="kalenda-error" role="alert">
          {error}
        </p>
      ) : null}
      <button
        type="submit"
        className="kalenda-btn kalenda-btn-primary"
        disabled={checking || !token.trim()}
      >
        {checking ? "Prüfe …" : "Anmelden"}
      </button>
    </form>
  );
}
