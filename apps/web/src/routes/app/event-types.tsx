import { createFileRoute } from "@tanstack/react-router";

import { PlaceholderPage } from "../../app/PlaceholderPage";

export const Route = createFileRoute("/app/event-types")({
  component: () => (
    <PlaceholderPage
      title="Event-Typen"
      description="Buchbare Angebote — Platzhalter. Legacy-Admin unter /admin bleibt vorerst."
    />
  ),
});
