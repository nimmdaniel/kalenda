import { createFileRoute } from "@tanstack/react-router";

import { EventTypesPage } from "../../app/event-types/EventTypesPage";

export const Route = createFileRoute("/app/event-types")({
  component: EventTypesPage,
});
