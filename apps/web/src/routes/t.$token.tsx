import { createFileRoute } from "@tanstack/react-router";

import { ManageBooking } from "../booking/ManageBooking";

export const Route = createFileRoute("/t/$token")({
  component: ManagePage,
});

function ManagePage() {
  const { token } = Route.useParams();
  return <ManageBooking token={token} />;
}
