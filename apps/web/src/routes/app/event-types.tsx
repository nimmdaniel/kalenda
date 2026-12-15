import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

import { EventTypesPage } from "../../app/event-types/EventTypesPage";

const searchSchema = z.object({
  q: z.string().optional().catch(undefined),
  status: z.enum(["all", "active", "inactive"]).optional().catch(undefined),
});

export type EventTypesSearch = z.infer<typeof searchSchema>;

export const Route = createFileRoute("/app/event-types")({
  validateSearch: searchSchema,
  component: EventTypesRoute,
});

function EventTypesRoute() {
  const search = Route.useSearch();
  return <EventTypesPage urlSearch={search} />;
}
