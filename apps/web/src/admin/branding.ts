/**
 * Instance branding / whitelabel (Quiet Desk).
 *
 * Persistenz: localStorage + optional VITE_WHITELABEL_* Defaults.
 * API-Persistenz ist Stub (`persistBrandingMock`) — echte Settings-API später.
 */

export type FontChoice = "system" | "serif" | "humanist" | "mono";

export type Branding = {
  name: string;
  /** Primary / CTA colour (maps to --color-accent). */
  primary: string;
  /** Secondary accent (swatches, highlights). */
  accent: string;
  background: string;
  /** Logo as data-URL stub (no remote storage). */
  logoDataUrl: string | null;
  font: FontChoice;
  customCss: string;
  headerHtml: string;
  footerHtml: string;
  confirmTitle: string;
  confirmDescription: string;
  confirmCta: string;
  showPoweredBy: boolean;
};

const STORAGE_KEY = "kalenda_branding";
export const ONBOARDING_DONE_KEY = "kalenda_onboarding_done";
export const CUSTOM_STYLE_ID = "kalenda-brand-custom-css";

const DEFAULT_PRIMARY = "#b8956c";
const DEFAULT_ACCENT = "#6b8f71";
const DEFAULT_BG = "#ffffff";

export const FONT_OPTIONS: { id: FontChoice; label: string; stack: string }[] = [
  {
    id: "system",
    label: "System (Quiet Desk)",
    stack: 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif',
  },
  {
    id: "serif",
    label: "Serif",
    stack: 'Georgia, "Times New Roman", Times, serif',
  },
  {
    id: "humanist",
    label: "Humanist Sans",
    stack: 'Verdana, "Trebuchet MS", Geneva, sans-serif',
  },
  {
    id: "mono",
    label: "Mono",
    stack: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
  },
];

function envName(): string {
  const v = import.meta.env.VITE_WHITELABEL_NAME;
  return typeof v === "string" && v.trim() ? v.trim() : "kalenda";
}

function envPrimary(): string {
  const v = import.meta.env.VITE_WHITELABEL_PRIMARY;
  return typeof v === "string" && isHex(v.trim()) ? v.trim() : DEFAULT_PRIMARY;
}

export function isHex(value: string): boolean {
  return /^#[0-9a-fA-F]{6}$/.test(value);
}

export function defaultBranding(): Branding {
  const primary = envPrimary();
  return {
    name: envName(),
    primary,
    accent: DEFAULT_ACCENT,
    background: DEFAULT_BG,
    logoDataUrl: null,
    font: "system",
    customCss: "",
    headerHtml: "",
    footerHtml: "",
    confirmTitle: "Termin bestätigt",
    confirmDescription: "Hallo {name} — Bestätigung geht an {email}.",
    confirmCta: "Termin verwalten",
    showPoweredBy: true,
  };
}

function fontStack(font: FontChoice): string {
  return FONT_OPTIONS.find((f) => f.id === font)?.stack ?? FONT_OPTIONS[0]!.stack;
}

export function normalizeBranding(partial: Partial<Branding> | null | undefined): Branding {
  const base = defaultBranding();
  if (!partial || typeof partial !== "object") return base;
  const font = FONT_OPTIONS.some((f) => f.id === partial.font)
    ? (partial.font as FontChoice)
    : base.font;
  return {
    name: partial.name?.trim() || base.name,
    primary: partial.primary && isHex(partial.primary) ? partial.primary : base.primary,
    accent: partial.accent && isHex(partial.accent) ? partial.accent : base.accent,
    background:
      partial.background && isHex(partial.background) ? partial.background : base.background,
    logoDataUrl:
      typeof partial.logoDataUrl === "string" && partial.logoDataUrl.startsWith("data:image/")
        ? partial.logoDataUrl
        : partial.logoDataUrl === null
          ? null
          : base.logoDataUrl,
    font,
    customCss: typeof partial.customCss === "string" ? partial.customCss : base.customCss,
    headerHtml: typeof partial.headerHtml === "string" ? partial.headerHtml : base.headerHtml,
    footerHtml: typeof partial.footerHtml === "string" ? partial.footerHtml : base.footerHtml,
    confirmTitle:
      typeof partial.confirmTitle === "string" && partial.confirmTitle.trim()
        ? partial.confirmTitle.trim()
        : base.confirmTitle,
    confirmDescription:
      typeof partial.confirmDescription === "string" && partial.confirmDescription.trim()
        ? partial.confirmDescription.trim()
        : base.confirmDescription,
    confirmCta:
      typeof partial.confirmCta === "string" && partial.confirmCta.trim()
        ? partial.confirmCta.trim()
        : base.confirmCta,
    showPoweredBy:
      typeof partial.showPoweredBy === "boolean" ? partial.showPoweredBy : base.showPoweredBy,
  };
}

export function loadBranding(): Branding {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultBranding();
    return normalizeBranding(JSON.parse(raw) as Partial<Branding>);
  } catch {
    return defaultBranding();
  }
}

export function saveBranding(branding: Branding | Partial<Branding>): void {
  // Merge onto disk so legacy callers (name+primary only) keep Epic-6 fields.
  const next = normalizeBranding({ ...loadBranding(), ...branding });
  localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
}

/** Mock API persist — writes localStorage only until Settings-API exists. */
export async function persistBrandingMock(
  branding: Branding,
): Promise<{ ok: true; storage: "localStorage" }> {
  saveBranding(branding);
  return { ok: true, storage: "localStorage" };
}

export function applyBranding(branding: Branding): void {
  if (typeof document === "undefined") return;
  const b = normalizeBranding(branding);
  const root = document.documentElement;
  root.style.setProperty("--color-accent", b.primary);
  root.style.setProperty(
    "--color-accent-hover",
    `color-mix(in srgb, ${b.primary} 82%, black)`,
  );
  root.style.setProperty(
    "--color-selection-wash",
    `color-mix(in srgb, ${b.primary} 35%, white)`,
  );
  root.style.setProperty("--color-brand-accent", b.accent);
  root.style.setProperty("--color-bg", b.background);
  root.style.setProperty("--font-sans", fontStack(b.font));

  let styleEl = document.getElementById(CUSTOM_STYLE_ID) as HTMLStyleElement | null;
  if (b.customCss.trim()) {
    if (!styleEl) {
      styleEl = document.createElement("style");
      styleEl.id = CUSTOM_STYLE_ID;
      document.head.appendChild(styleEl);
    }
    styleEl.textContent = b.customCss;
  } else if (styleEl) {
    styleEl.remove();
  }
}

/** CSS variables for an isolated preview root (does not touch document). */
export function brandingPreviewStyle(branding: Branding): Record<string, string> {
  const b = normalizeBranding(branding);
  return {
    ["--color-accent"]: b.primary,
    ["--color-accent-hover"]: `color-mix(in srgb, ${b.primary} 82%, black)`,
    ["--color-selection-wash"]: `color-mix(in srgb, ${b.primary} 35%, white)`,
    ["--color-brand-accent"]: b.accent,
    ["--color-bg"]: b.background,
    ["--font-sans"]: fontStack(b.font),
    background: b.background,
    fontFamily: fontStack(b.font),
    color: "var(--color-ink)",
  };
}

export function formatConfirmDescription(
  template: string,
  guest: { name: string; email: string },
): string {
  return template
    .replaceAll("{name}", guest.name)
    .replaceAll("{email}", guest.email);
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

/** Merge partial updates onto current branding (preserves unset fields). */
export function mergeBranding(current: Branding, patch: Partial<Branding>): Branding {
  return normalizeBranding({ ...current, ...patch });
}
