import { Link, Outlet, useNavigate, useRouterState } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import { applyBranding, loadBranding } from "../admin/branding";
import { useAuth } from "../auth/AuthProvider";
import { ensureMemberFromSession } from "./team/store";
import { ROLE_LABELS } from "./team/types";
import { APP_NAV } from "./nav";


function pathActive(current: string, to: string): boolean {
  if (to === "/app") return current === "/app" || current === "/app/";
  return current === to || current.startsWith(`${to}/`);
}

export function AppShell() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [menuOpen, setMenuOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [brandName, setBrandName] = useState("kalenda");

  useEffect(() => {
    const b = loadBranding();
    applyBranding(b);
    setBrandName(b.name);
  }, []);

  useEffect(() => {
    if (user) ensureMemberFromSession(user);
  }, [user]);


  useEffect(() => {
    setMenuOpen(false);
    setUserMenuOpen(false);
  }, [pathname]);

  return (
    <div className="kalenda kalenda-shell">
      <a className="kalenda-skip" href="#kalenda-main">
        Zum Inhalt
      </a>

      <header className="kalenda-topbar">
        <button
          type="button"
          className="kalenda-btn kalenda-btn-secondary kalenda-shell-menu-btn"
          aria-expanded={menuOpen}
          aria-controls="kalenda-sidebar"
          onClick={() => setMenuOpen((o) => !o)}
        >
          Menü
        </button>
        <Link to="/app" className="kalenda-shell-brand kalenda-shell-brand-top">
          {brandName}
        </Link>
        <div className="kalenda-shell-top-actions">
          <div className="kalenda-shell-user">
            <button
              type="button"
              className="kalenda-btn kalenda-btn-secondary"
              aria-expanded={userMenuOpen}
              aria-haspopup="menu"
              onClick={() => setUserMenuOpen((o) => !o)}
            >
              {user?.name ?? "Konto"}
              {user?.role ? (
                <span className="kalenda-status" style={{ marginLeft: "0.35rem" }}>
                  {ROLE_LABELS[user.role]}
                </span>
              ) : null}
            </button>
            {userMenuOpen ? (
              <div className="kalenda-shell-user-menu" role="menu">
                <div className="kalenda-shell-user-item" style={{ cursor: "default" }}>
                  <span className="kalenda-muted">
                    {user?.email}
                    {user?.role ? ` · ${ROLE_LABELS[user.role]}` : ""}
                  </span>
                </div>
                <Link
                  to="/app/settings/profile"
                  className="kalenda-shell-user-item"
                  role="menuitem"
                >
                  Profil
                </Link>
                <Link to="/app/team" className="kalenda-shell-user-item" role="menuitem">
                  Team
                </Link>
                <Link to="/app/settings" className="kalenda-shell-user-item" role="menuitem">
                  Einstellungen
                </Link>
                <button
                  type="button"
                  className="kalenda-shell-user-item"
                  role="menuitem"
                  disabled
                  title="Mehrere Sessions später"
                >
                  Account wechseln (bald)
                </button>
                <button
                  type="button"
                  className="kalenda-shell-user-item"
                  role="menuitem"
                  onClick={() => {
                    signOut();
                    void navigate({ to: "/login" });
                  }}
                >
                  Abmelden
                </button>
              </div>
            ) : null}
          </div>
        </div>
      </header>

      {menuOpen ? (
        <button
          type="button"
          className="kalenda-shell-backdrop"
          aria-label="Menü schließen"
          onClick={() => setMenuOpen(false)}
        />
      ) : null}

      <div className="kalenda-shell-body">
        <aside
          id="kalenda-sidebar"
          className={menuOpen ? "kalenda-sidebar kalenda-sidebar-open" : "kalenda-sidebar"}
        >
          <Link to="/app" className="kalenda-shell-brand kalenda-sidebar-brand">
            {brandName}
          </Link>
          <nav className="kalenda-stack-sm" aria-label="App">
            {APP_NAV.map((item) => {
              const active = pathActive(pathname, item.to);
              return (
                <Link
                  key={item.to}
                  href={item.to}
                  className={
                    active ? "kalenda-nav-link kalenda-nav-link-active" : "kalenda-nav-link"
                  }
                  aria-current={active ? "page" : undefined}
                >
                  <span className="kalenda-nav-label">{item.label}</span>
                  <span className="kalenda-nav-desc">{item.description}</span>
                </Link>
              );
            })}
          </nav>
          <p className="kalenda-muted" style={{ marginTop: "auto" }}>
            <Link to="/" className="kalenda-token">
              Öffentliche Buchung
            </Link>
          </p>
        </aside>

        <main id="kalenda-main" className="kalenda-shell-main">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
