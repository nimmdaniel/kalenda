import { z } from "zod";

/** Shared guest-field rules — keep in sync with `api/booking_schema.py`. */

const phoneRegex = /^[\d\s+().\-/]{4,40}$/;

export function bookingGuestSchema(opts: { phoneRequired: boolean }) {
  return z.object({
    guest_name: z
      .string()
      .trim()
      .min(1, "Bitte gib deinen Namen an.")
      .max(120, "Name ist zu lang."),
    guest_email: z
      .string()
      .trim()
      .min(1, "E-Mail ist erforderlich.")
      .email("Bitte gib eine gültige E-Mail-Adresse an."),
    guest_phone: z.string().trim().max(40, "Telefonnummer ist zu lang."),
    guest_note: z.string().trim().max(2000, "Notiz ist zu lang.").optional().default(""),
    privacy_accepted: z.boolean().refine((v) => v, {
      message: "Bitte bestätige die Datenschutzerklärung.",
    }),
    website: z.string().max(0, "Ungültige Übermittlung.").optional().default(""),
  });
}

export type BookingGuestFormValues = z.infer<ReturnType<typeof bookingGuestSchema>>;

export function validateGuestForm(
  values: BookingGuestFormValues,
  opts: { phoneRequired: boolean },
):
  | { ok: true }
  | { ok: false; fieldErrors: Record<string, string> } {
  const parsed = bookingGuestSchema(opts).safeParse(values);
  if (parsed.success) {
    const phone = (values.guest_phone ?? "").trim();
    if (opts.phoneRequired && !phone) {
      return { ok: false, fieldErrors: { guest_phone: "Telefonnummer ist erforderlich." } };
    }
    if (phone && !phoneRegex.test(phone)) {
      return { ok: false, fieldErrors: { guest_phone: "Telefonnummer enthält ungültige Zeichen." } };
    }
    return { ok: true };
  }
  const fieldErrors: Record<string, string> = {};
  for (const issue of parsed.error.issues) {
    const key = String(issue.path[0] ?? "_form");
    if (!fieldErrors[key]) fieldErrors[key] = issue.message;
  }
  return { ok: false, fieldErrors };
}