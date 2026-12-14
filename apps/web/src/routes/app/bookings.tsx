import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

import { BookingsPage } from "../../app/bookings/BookingsPage";

const searchSchema = z.object({
  bucket: z.enum(["upcoming", "past", "cancelled"]).optional().catch(undefined),
  q: z.string().optional().catch(undefined),
  eventType: z.string().optional().catch(undefined),
  from: z.string().optional().catch(undefined),
  to: z.string().optional().catch(undefined),
});

export type BookingsSearch = z.infer<typeof searchSchema>;

export const Route = createFileRoute("/app/bookings")({
  validateSearch: searchSchema,
  component: BookingsRoute,
});

function BookingsRoute() {
  const search = Route.useSearch();
  return <BookingsPage urlSearch={search} />;
}