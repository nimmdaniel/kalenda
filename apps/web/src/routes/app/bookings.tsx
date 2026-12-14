import { createFileRoute } from "@tanstack/react-router";

import { BookingsPage } from "../../app/bookings/BookingsPage";

export const Route = createFileRoute("/app/bookings")({
  component: BookingsPage,
});
