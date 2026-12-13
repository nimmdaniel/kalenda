import { createFileRoute } from "@tanstack/react-router";

import { EventList } from "../booking/EventList";

/** kalenda landing: lists active event types, each linking to `/b/<slug>`. */
export const Route = createFileRoute("/")({
  component: EventList,
});
