import { Link, createFileRoute } from "@tanstack/react-router";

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
          Willkommen{user?.name ? `, ${user.name}` : ""}. Foundation-Shell — Fachmodule folgen.
        </p>
      </header>

      <div className="kalenda-stat-grid">
        {APP_NAV.filter((n) => n.to !== "/app").map((item) => (
          <Link
            key={item.to}
            href={item.to}
            className="kalenda-stat"
            style={{ textDecoration: "none" }}
          >
            <p className="kalenda-title">{item.label}</p>
            <p className="kalenda-muted">{item.description}</p>
          </Link>
        ))}
      </div>

      <div className="kalenda-panel-muted kalenda-stack-sm">
        <p className="kalenda-title">Nächste Schritte</p>
        <p className="kalenda-body">
          Event-Typen, Verfügbarkeit und Buchungsflow sind Out of Scope für diesen Epic. Nutze die
          Navigation — jeder Eintrag führt auf eine echte Route mit Empty-State.
        </p>
      </div>
    </section>
  );
}
