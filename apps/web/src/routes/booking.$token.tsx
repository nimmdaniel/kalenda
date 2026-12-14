import { createFileRoute } from "@tanstack/react-router";

import { BookingConfirmationPage } from "../booking/BookingConfirmationPage";

export const Route = createFileRoute("/booking/$token")({
  component: BookingConfirmRoute,
});

function BookingConfirmRoute() {
  const { token } = Route.useParams();
  return <BookingConfirmationPage token={token} />;
}