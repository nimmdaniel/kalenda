import { createFileRoute, useNavigate } from "@tanstack/react-router";

import { BookingFlow } from "../booking/BookingFlow";
import { mergeBookingSearch, type BookingFlowSearch, bookingFlowSearchSchema } from "../booking/bookingSearch";

export const Route = createFileRoute("/embed/$slug")({
  validateSearch: bookingFlowSearchSchema,
  component: EmbedBookingPage,
});

function EmbedBookingPage() {
  const { slug } = Route.useParams();
  const search = Route.useSearch();
  const navigate = useNavigate();
  const theme =
    search.theme === "light" || search.theme === "dark" ? search.theme : "auto";

  const setSearch = (patch: Partial<BookingFlowSearch>) => {
    void navigate({
      to: "/embed/$slug",
      params: { slug },
      search: (prev) => mergeBookingSearch(prev as BookingFlowSearch, patch),
    });
  };

  if (!slug?.trim()) {
    return (
      <main className="kalenda kalenda-page kalenda-page-booking kalenda-page-embed">
        <p className="kalenda-error" role="alert">
          Kein Event-Type-Slug — Embed-URL ungültig.
        </p>
      </main>
    );
  }

  return (
    <BookingFlow
      slug={slug}
      paidQuery={search.paid}
      embed
      hideHeader={search.hideHeader === "1" || search.hideHeader === "true"}
      theme={theme}
      primaryOverride={search.primary}
      urlSearch={search}
      onSearchChange={setSearch}
    />
  );
}