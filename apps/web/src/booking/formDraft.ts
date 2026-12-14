const prefix = "kalenda-booking-draft:";

export type FormDraft = {
  guestName: string;
  guestEmail: string;
  guestPhone: string;
  notes: string;
  answers: Record<string, string>;
  privacyAccepted: boolean;
};

export function loadFormDraft(slug: string): FormDraft | null {
  try {
    const raw = sessionStorage.getItem(prefix + slug);
    if (!raw) return null;
    return JSON.parse(raw) as FormDraft;
  } catch {
    return null;
  }
}

export function saveFormDraft(slug: string, draft: FormDraft): void {
  try {
    sessionStorage.setItem(prefix + slug, JSON.stringify(draft));
  } catch {
    /* ignore quota */
  }
}

export function clearFormDraft(slug: string): void {
  try {
    sessionStorage.removeItem(prefix + slug);
  } catch {
    /* ignore */
  }
}