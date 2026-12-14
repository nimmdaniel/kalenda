import { Link, createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { z } from "zod";

import { applyBranding, loadBranding } from "../admin/branding";
import { useAuth } from "../auth/AuthProvider";
import { AuthError, getSession } from "../auth/session";

const searchSchema = z.object({
  redirect: z.string().optional().catch(undefined),
});

export const Route = createFileRoute("/login")({
  validateSearch: searchSchema,
  beforeLoad: ({ search }) => {
    if (getSession()) {
      throw redirect({ href: appRedirect(search.redirect) });
    }
  },
  component: LoginPage,
  staticData: { landing: false },
});

function appRedirect(redirectTo: string | undefined): string {
  if (redirectTo?.startsWith("/app")) return redirectTo;
  return "/app";
}

function LoginPage() {
  const { signIn } = useAuth();
  const navigate = useNavigate();
  const { redirect: redirectTo } = Route.useSearch();
  const [email, setEmail] = useState("demo@kalenda.local");
  const [password, setPassword] = useState("demodem");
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
      await signIn(email, password);
      await navigate({ href: appRedirect(redirectTo) });
    } catch (err) {
      setError(err instanceof AuthError ? err.message : "Login fehlgeschlagen.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="kalenda kalenda-page" style={{ maxWidth: "24rem", justifyContent: "center" }}>
      <header className="kalenda-stack-sm">
        <h1 className="kalenda-display">{brandName}</h1>
        <p className="kalenda-muted">Anmelden — Mock-Auth (kein Backend).</p>
      </header>

      {error ? (
        <p className="kalenda-error" role="alert">
          {error}
        </p>
      ) : null}

      <form className="kalenda-panel kalenda-stack" onSubmit={onSubmit}>
        <div className="kalenda-field">
          <label className="kalenda-label" htmlFor="login-email">
            E-Mail
          </label>
          <input
            id="login-email"
            className="kalenda-input"
            type="email"
            autoComplete="username"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>
        <div className="kalenda-field">
          <label className="kalenda-label" htmlFor="login-password">
            Passwort
          </label>
          <input
            id="login-password"
            className="kalenda-input"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>
        <button type="submit" className="kalenda-btn kalenda-btn-primary" disabled={loading}>
          {loading ? "Melde an …" : "Anmelden"}
        </button>
      </form>

      <p className="kalenda-muted">
        Demo: demo@kalenda.local / demodem ·{" "}
        <Link to="/signup" search={{ redirect: redirectTo }}>
          Konto anlegen
        </Link>
      </p>
      <p className="kalenda-muted">
        <Link to="/">Zur öffentlichen Buchung</Link>
      </p>
    </main>
  );
}
