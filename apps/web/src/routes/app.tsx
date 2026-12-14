import { createFileRoute } from "@tanstack/react-router";

import { AppShell } from "../app/AppShell";
import { RequireAuth } from "../app/RequireAuth";

export const Route = createFileRoute("/app")({
  component: AppLayout,
  staticData: { landing: false },
});

function AppLayout() {
  return (
    <RequireAuth>
      <AppShell />
    </RequireAuth>
  );
}
