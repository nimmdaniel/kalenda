import { createFileRoute } from "@tanstack/react-router";

import { apiOrigin } from "../api-origin";
import { env } from "../env";
import { EventList } from "../booking/EventList";

/** kalenda landing: lists active event types, each linking to `/b/<slug>`. */
export const Route = createFileRoute("/")({
  head: () => ({
    links: [{
      rel: "preload",
      as: "fetch",
      crossOrigin: "anonymous",
      href: `${apiOrigin(env.VITE_API_URL)}/api/booking/eventtypes`,
    }],
  }),
  component: EventList,
});
