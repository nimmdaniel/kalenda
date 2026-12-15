import { createFileRoute, useNavigate } from "@tanstack/react-router";

import { BookingFlow } from "../booking/BookingFlow";
import { bookingFlowSearchSchema, mergeBookingSearch, type BookingFlowSearch } from "../booking/bookingSearch";

export const Route = createFileRoute("/daniel/$slug")({
  validateSearch: bookingFlowSearchSchema,
  component: BookingPage,
});

function BookingPage() {
  const { slug } = Route.useParams();
  const search = Route.useSearch();
  const navigate = useNavigate();

  const setSearch = (patch: Partial<BookingFlowSearch>) => {
    void navigate({
      to: "/daniel/$slug",
      params: { slug },
      search: (prev) => mergeBookingSearch(prev as BookingFlowSearch, patch),
    });
  };

  return <BookingFlow slug={slug} paidQuery={search.paid} urlSearch={search} onSearchChange={setSearch} />;
}
