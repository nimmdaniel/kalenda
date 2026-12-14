import { createFileRoute, useSearch } from "@tanstack/react-router";

import { BookingFlow } from "../booking/BookingFlow";

type EmbedSearch = {
  hideHeader?: string;
  theme?: string;
  primary?: string;
  paid?: string;
};

export const Route = createFileRoute("/embed/$slug")({
  component: EmbedBookingPage,
});

function EmbedBookingPage() {
  const { slug } = Route.useParams();
  const search = useSearch({ strict: false }) as EmbedSearch;
  const theme =
    search.theme === "light" || search.theme === "dark" ? search.theme : "auto";

  if (!slug?.trim()) {
    return (
      <main className="kalenda kalenda-page">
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
    />
  );
}
