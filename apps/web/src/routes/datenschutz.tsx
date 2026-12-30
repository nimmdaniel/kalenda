import { Link, createFileRoute } from "@tanstack/react-router";

import { privacyPolicyUrl } from "../booking/privacy";

export const Route = createFileRoute("/datenschutz")({
  component: DatenschutzPage,
  staticData: { landing: false },
});

function DatenschutzPage() {
  const configured = import.meta.env.VITE_PRIVACY_URL as string | undefined;
  const external = configured?.trim() ? configured.trim() : null;

  return (
    <main className="kalenda kalenda-page kalenda-stack">
      <h1 className="kalenda-title">Datenschutz</h1>
      {external ? (
        <p className="kalenda-body">
          Die Datenschutzerklärung liegt unter{" "}
          <a href={external} rel="noopener noreferrer">
            {external}
          </a>
          .
        </p>
      ) : (
        <div className="kalenda-stack-sm kalenda-body">
          <p>
            Platzhalter für die Datenschutzerklärung dieser Kalenda-Instanz. In Produktion entweder{" "}
            <code>VITE_PRIVACY_URL</code> setzen oder diese Seite durch deinen Rechtstext ersetzen.
          </p>
          <p className="kalenda-muted">
            Fallback-URL aus dem Buchungsflow:{" "}
            <a href={privacyPolicyUrl()}>{privacyPolicyUrl()}</a>
          </p>
        </div>
      )}
      <p>
        <Link to="/">← Alle Termine</Link>
      </p>
    </main>
  );
}