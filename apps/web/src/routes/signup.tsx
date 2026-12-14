import { Link, createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { z } from "zod";

import { applyBranding, loadBranding } from "../admin/branding";
import { useAuth } from "../auth/AuthProvider";
import { AuthError, getSession } from "../auth/session";

const searchSchema = z.object({
  redirect: z.string().optional().catch(undefined),
});

export const Route = createFileRoute("/signup")({
  validateSearch: searchSchema,
  beforeLoad: ({ search }) => {
    if (getSession()) {
      throw redirect({ href: search.redirect?.startsWith("/app") ? search.redirect : "/app" });
    }
  },
  component: SignupPage,
  staticData: { landing: false },
});

function SignupPage() {
  const { signUp } = useAuth();
  const navigate = useNavigate();
  const { redirect: redirectTo } = Route.useSearch();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [brandName, setBrandName] = useState("kalenda");

  useEffect(() => {
    const b = loadBranding();
    applyBranding(b);
    setBrandName(b.name);
  }, []);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      await signUp(name, email, password);
      await navigate({
        href: redirectTo?.startsWith("/app") ? redirectTo : "/app",
      });
    } catch (err) {
      setError(err instanceof AuthError ? err.message : "Registrierung fehlgeschlagen.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="kalenda kalenda-page" style={{ maxWidth: "24rem", justifyContent: "center" }}>
      <header className="kalenda-stack-sm">
        <h1 className="kalenda-display">{brandName}</h1>
        <p className="kalenda-muted">Konto anlegen — lokal, ohne Server.</p>
      </header>

      {error ? (
        <p className="kalenda-error" role="alert">
          {error}
        </p>
      ) : null}

      <form className="kalenda-panel kalenda-stack" onSubmit={onSubmit}>
        <div className="kalenda-field">
          <label className="kalenda-label" htmlFor="su-name">
            Name
          </label>
          <input
            id="su-name"
            className="kalenda-input"
            autoComplete="name"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </div>
        <div className="kalenda-field">
          <label className="kalenda-label" htmlFor="su-email">
            E-Mail
          </label>
          <input
            id="su-email"
            className="kalenda-input"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>
        <div className="kalenda-field">
          <label className="kalenda-label" htmlFor="su-password">
            Passwort
          </label>
          <input
            id="su-password"
            className="kalenda-input"
            type="password"
            autoComplete="new-password"
            required
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>
        <button type="submit" className="kalenda-btn kalenda-btn-primary" disabled={loading}>
          {loading ? "Lege an …" : "Registrieren"}
        </button>
      </form>

      <p className="kalenda-muted">
        Schon ein Konto?{" "}
        <Link to="/login" search={{ redirect: redirectTo }}>
          Anmelden
        </Link>
      </p>
    </main>
  );
}
