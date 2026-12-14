/**
 * Instance branding for Quiet Desk.
 *
 * Backend-Annahme: Bis `/admin/settings` (Whitelabel) existiert, leben Name und
 * Akzentfarbe in localStorage; Build-Defaults aus VITE_WHITELABEL_NAME /
 * VITE_WHITELABEL_PRIMARY (sonst Quiet-Desk-Sand `#b8956c` / „kalenda“).
 */

export type Branding = {
  name: string;
  primary: string;
};

const STORAGE_KEY = "kalenda_branding";
export const ONBOARDING_DONE_KEY = "kalenda_onboarding_done";

const DEFAULT_PRIMARY = "#b8956c";

function envName(): string {
  const v = import.meta.env.VITE_WHITELABEL_NAME;
  return typeof v === "string" && v.trim() ? v.trim() : "kalenda";
}

function envPrimary(): string {
  const v = import.meta.env.VITE_WHITELABEL_PRIMARY;
  return typeof v === "string" && /^#[0-9a-fA-F]{6}$/.test(v.trim())
    ? v.trim()
    : DEFAULT_PRIMARY;
}

export function defaultBranding(): Branding {
  return { name: envName(), primary: envPrimary() };
}

export function loadBranding(): Branding {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultBranding();
    const parsed = JSON.parse(raw) as Partial<Branding>;
    return {
      name: parsed.name?.trim() || envName(),
      primary:
        parsed.primary && /^#[0-9a-fA-F]{6}$/.test(parsed.primary)
          ? parsed.primary
          : envPrimary(),
    };
  } catch {
    return defaultBranding();
  }
}

export function saveBranding(branding: Branding): void {
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({
      name: branding.name.trim() || "kalenda",
      primary: branding.primary,
    }),
  );
}

export function applyBranding(branding: Branding): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.style.setProperty("--color-accent", branding.primary);
  root.style.setProperty(
    "--color-accent-hover",
    `color-mix(in srgb, ${branding.primary} 82%, black)`,
  );
  root.style.setProperty(
    "--color-selection-wash",
    `color-mix(in srgb, ${branding.primary} 35%, white)`,
  );
}

export function isOnboardingDone(): boolean {
  try {
    return localStorage.getItem(ONBOARDING_DONE_KEY) === "1";
  } catch {
    return true;
  }
}

export function markOnboardingDone(): void {
  localStorage.setItem(ONBOARDING_DONE_KEY, "1");
}

export function resetOnboardingDone(): void {
  localStorage.removeItem(ONBOARDING_DONE_KEY);
}
