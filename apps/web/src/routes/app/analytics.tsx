import { createFileRoute } from "@tanstack/react-router";

import { PlaceholderPage } from "../../app/PlaceholderPage";

export const Route = createFileRoute("/app/analytics")({
  component: () => (
    <PlaceholderPage
      title="Analytics"
      description="Aufrufe und Conversion — Platzhalter bis Daten angebunden sind."
    />
  ),
});
