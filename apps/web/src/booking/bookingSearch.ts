import { z } from "zod";

/** Shared search params for `/daniel/$slug`, `/b/$slug` and `/embed/$slug`. */
export const bookingFlowSearchSchema = z.object({
  paid: z.string().optional().catch(undefined),
  utm_source: z.string().optional().catch(undefined),
  utm_medium: z.string().optional().catch(undefined),
  utm_campaign: z.string().optional().catch(undefined),
  day: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional()
    .catch(undefined),
  slot: z.string().optional().catch(undefined),
  step: z.enum(["pick", "form"]).optional().catch(undefined),
  /** Confirmed booking — reload shows confirmation without re-POST. */
  token: z.string().optional().catch(undefined),
  hideHeader: z.string().optional().catch(undefined),
  theme: z.string().optional().catch(undefined),
  primary: z.string().optional().catch(undefined),
});

export type BookingFlowSearch = z.infer<typeof bookingFlowSearchSchema>;

export function mergeBookingSearch(
  prev: BookingFlowSearch,
  patch: Partial<BookingFlowSearch>,
): BookingFlowSearch {
  const next = { ...prev, ...patch };
  for (const key of Object.keys(next) as (keyof BookingFlowSearch)[]) {
    if (next[key] === undefined) delete next[key];
  }
  return bookingFlowSearchSchema.parse(next);
}