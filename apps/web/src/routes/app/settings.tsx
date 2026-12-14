import { Link, Outlet, createFileRoute, useRouterState } from "@tanstack/react-router";

export const Route = createFileRoute("/app/settings")({
  component: SettingsLayout,
});

function SettingsLayout() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const items = [
    { to: "/app/settings" as const, label: "Übersicht", exact: true },
    { to: "/app/settings/profile" as const, label: "Profil", exact: false },
    { to: "/app/settings/branding" as const, label: "Marke", exact: false },
    { to: "/app/settings/calendars" as const, label: "Kalender", exact: false },
    { to: "/app/settings/notifications" as const, label: "Notifications", exact: false },
  ];

  return (
    <section className="kalenda-stack">
      <header className="kalenda-stack-sm">
        <h1 className="kalenda-headline">Einstellungen</h1>
        <p className="kalenda-muted">
          Konto, Whitelabel, Kalender und Notifications — Multi-User Light aktiv (Team unter
          Navigation). Persistenz Mock/localStorage.
        </p>



      </header>
      <nav className="kalenda-row" aria-label="Einstellungen">
        {items.map((item) => {
          const active = item.exact
            ? pathname === "/app/settings" || pathname === "/app/settings/"
            : pathname.startsWith(item.to);
          return (
            <Link
              key={item.to}
              to={item.to}
              className={
                active ? "kalenda-btn kalenda-btn-primary" : "kalenda-btn kalenda-btn-secondary"
              }
              aria-current={active ? "page" : undefined}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>
      <Outlet />
    </section>
  );
}
