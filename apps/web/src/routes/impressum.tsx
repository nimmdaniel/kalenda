import { Link, createFileRoute } from "@tanstack/react-router";

import { imprintUrl } from "../booking/privacy";

export const Route = createFileRoute("/impressum")({
  component: ImpressumPage,
  staticData: { landing: false },
});

function ImpressumPage() {
  const configured = import.meta.env.VITE_IMPRINT_URL as string | undefined;
  const external = configured?.trim() ? configured.trim() : null;

  return (
    <main className="kalenda kalenda-page kalenda-stack">
      <h1 className="kalenda-title">Impressum</h1>
      {external ? (
        <p className="kalenda-body">
          Das Impressum liegt unter{" "}
          <a href={external} rel="noopener noreferrer">
            {external}
          </a>
          .
        </p>
      ) : (
        <div className="kalenda-stack-sm kalenda-body">
          <p>
            Platzhalter-Impressum für diese Kalenda-Instanz. In Produktion{" "}
            <code>VITE_IMPRINT_URL</code> setzen oder hier Stammdaten pflegen.
          </p>
          <p className="kalenda-muted">
            Fallback-URL aus dem Buchungsflow: <a href={imprintUrl()}>{imprintUrl()}</a>
          </p>
        </div>
      )}
      <p>
        <Link to="/">← Alle Termine</Link>
      </p>
    </main>
  );
}