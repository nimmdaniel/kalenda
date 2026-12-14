import { createFileRoute } from "@tanstack/react-router";

import { PlaceholderPage } from "../../app/PlaceholderPage";

export const Route = createFileRoute("/app/bookings")({
  component: () => (
    <PlaceholderPage
      title="Buchungen"
      description="Kommende und vergangene Termine — Platzhalter bis zum Buchungs-Epic."
    />
  ),
});
