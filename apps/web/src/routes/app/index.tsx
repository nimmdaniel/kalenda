import { Link, createFileRoute } from "@tanstack/react-router";

import { BookingsHomeSummary } from "../../app/bookings/BookingsHomeSummary";
import { APP_NAV } from "../../app/nav";
import { useAuth } from "../../auth/AuthProvider";

export const Route = createFileRoute("/app/")({
  component: DashboardPage,
});

function DashboardPage() {
  const { user } = useAuth();

  return (
    <section className="kalenda-stack">
      <header className="kalenda-stack-sm">
        <h1 className="kalenda-headline">Übersicht</h1>
        <p className="kalenda-muted">
          Willkommen{user?.name ? `, ${user.name}` : ""}. Deine nächsten Termine auf einen Blick.
        </p>
      </header>

      <BookingsHomeSummary />

      <div className="kalenda-stat-grid">
        {APP_NAV.filter((n) => n.to !== "/app" && n.to !== "/app/bookings").map((item) => (
          <Link
            key={item.to}
            href={item.to}
            className="kalenda-stat"
            style={{ textDecoration: "none", minHeight: "var(--hit-min)" }}
          >
            <p className="kalenda-title">{item.label}</p>
            <p className="kalenda-muted">{item.description}</p>
          </Link>
        ))}
        <Link
          to="/app/bookings"
          className="kalenda-stat"
          style={{ textDecoration: "none", minHeight: "var(--hit-min)" }}
        >
          <p className="kalenda-title">Alle Buchungen</p>
          <p className="kalenda-muted">Liste, Filter, Detail & Storno</p>
        </Link>
      </div>
    </section>
  );
}