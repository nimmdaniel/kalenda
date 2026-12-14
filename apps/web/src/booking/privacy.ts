/** Configurable privacy notice link (Epic 13). Override via `VITE_PRIVACY_URL`. */

export function privacyPolicyUrl(): string {
  const v = import.meta.env.VITE_PRIVACY_URL;
  if (typeof v === "string" && v.trim()) return v.trim();
  return "/datenschutz";
}

export function imprintUrl(): string {
  const v = import.meta.env.VITE_IMPRINT_URL;
  if (typeof v === "string" && v.trim()) return v.trim();
  return "/impressum";
}

export const PRIVACY_CHECKBOX_LABEL =
  "Ich habe die Datenschutzerklärung gelesen und stimme der Verarbeitung meiner Angaben für diese Buchung zu.";