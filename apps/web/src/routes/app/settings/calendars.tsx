import { createFileRoute } from "@tanstack/react-router";

import { ConnectionsPage } from "../../../app/connections/ConnectionsPage";

export const Route = createFileRoute("/app/settings/calendars")({
  component: ConnectionsPage,
});
