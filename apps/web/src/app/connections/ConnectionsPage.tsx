import { Link } from "@tanstack/react-router";

/** Calendar sources are server configured in the admin trainer settings. */
export function ConnectionsPage() {
  return (
    <section className="kalenda-stack">
      <header className="kalenda-stack-sm">
        <h1 className="kalenda-headline">Kalender und Konfliktprüfung</h1>
        <p className="kalenda-muted">
          Kalender für die Buchungsverfügbarkeit werden serverseitig pro Trainer konfiguriert.
          Browser-Verbindungen sind keine Konfliktquelle.
        </p>
      </header>
      <div className="kalenda-panel-muted kalenda-stack-sm">
        <h2 className="kalenda-title">Kalenderquelle im Admin verwalten</h2>
        <p className="kalenda-body">
          Hinterlege dort den calcurse-Datenordner oder die Google-Kalender-ID eines Trainers.
          Ohne eigene Zuordnung verwendet der Trainer die Instanz-Standardquelle. Die API zieht
          belegte Zeiten von dort ab.
        </p>
        <Link to="/admin" className="kalenda-btn kalenda-btn-primary">
          Admin öffnen
        </Link>
      </div>
    </section>
  );
}
