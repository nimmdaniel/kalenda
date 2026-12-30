import { createFileRoute, useNavigate } from "@tanstack/react-router";

import { apiOrigin } from "../api-origin";
import { env } from "../env";
import { BookingFlow } from "../booking/BookingFlow";
import { guestAvailabilityUrl } from "../booking/data";
import { bookingFlowSearchSchema, mergeBookingSearch, type BookingFlowSearch } from "../booking/bookingSearch";

export const Route = createFileRoute("/b/$slug")({
  validateSearch: bookingFlowSearchSchema,
  head: ({ params }) => ({
    links: [
      `${apiOrigin(env.VITE_API_URL)}/api/booking/eventtypes/${encodeURIComponent(params.slug)}`,
      guestAvailabilityUrl(params.slug),
    ].map((href) => ({ rel: "preload", as: "fetch", crossOrigin: "anonymous", href })),
  }),
  component: BookingPage,
});

function BookingPage() {
  const { slug } = Route.useParams();
  const search = Route.useSearch();
  const navigate = useNavigate();

  const setSearch = (patch: Partial<BookingFlowSearch>) => {
    void navigate({
      to: "/b/$slug",
      params: { slug },
      search: (prev) => mergeBookingSearch(prev as BookingFlowSearch, patch),
    });
  };

  return <BookingFlow slug={slug} paidQuery={search.paid} urlSearch={search} onSearchChange={setSearch} />;
}