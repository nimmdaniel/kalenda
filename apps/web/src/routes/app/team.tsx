import { createFileRoute } from "@tanstack/react-router";

import { PlaceholderPage } from "../../app/PlaceholderPage";

export const Route = createFileRoute("/app/team")({
  component: () => (
    <PlaceholderPage
      title="Team"
      description="Trainer und Round-Robin — Platzhalter."
    />
  ),
});
