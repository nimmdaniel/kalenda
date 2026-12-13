import { createFileRoute, useSearch } from "@tanstack/react-router";

import { BookingFlow } from "../booking/BookingFlow";

export const Route = createFileRoute("/b/$slug")({
  component: BookingPage,
});

function BookingPage() {
  const { slug } = Route.useParams();
  const search = useSearch({ strict: false }) as { paid?: string };
  return <BookingFlow slug={slug} paidQuery={search.paid} />;
}
