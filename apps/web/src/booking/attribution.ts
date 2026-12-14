/**
 * Ad attribution for booking forms (issue #52).
 *
 * Backend-Annahme: UTM/Click-IDs landen in `Booking.answers` unter festen Keys
 * (`utm_*`, `fbclid`, `gclid`). Dedizierte Spalten / Espo-Mapping kommen später (#51/#53).
 *
 * Consent: 30-Tage-First-Touch-Cookie nur wenn `kalenda_tracking_consent=1`.
 * Ohne Consent: Parameter aus der aktuellen URL (und sessionStorage) für genau
 * diese Buchung — kein Cross-Visit-Tracking.
 */

export const ATTRIBUTION_KEYS = [
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_content",
  "utm_id",
  "fbclid",
  "gclid",
] as const;

export type AttributionKey = (typeof ATTRIBUTION_KEYS)[number];
export type Attribution = Partial<Record<AttributionKey, string>>;

const SESSION_KEY = "kalenda_attribution";
const COOKIE_KEY = "kalenda_ft_attribution";
const CONSENT_KEY = "kalenda_tracking_consent";
const COOKIE_DAYS = 30;

function readConsent(): boolean {
  try {
    return localStorage.getItem(CONSENT_KEY) === "1";
  } catch {
    return false;
  }
}

export function setTrackingConsent(allowed: boolean): void {
  try {
    if (allowed) localStorage.setItem(CONSENT_KEY, "1");
    else localStorage.removeItem(CONSENT_KEY);
  } catch {
    /* ignore */
  }
  if (!allowed) {
    document.cookie = `${COOKIE_KEY}=; Max-Age=0; Path=/; SameSite=Lax`;
  }
}

export function hasTrackingConsent(): boolean {
  return readConsent();
}

function fromSearch(search: string): Attribution {
  const params = new URLSearchParams(search.startsWith("?") ? search : `?${search}`);
  const out: Attribution = {};
  for (const key of ATTRIBUTION_KEYS) {
    const v = params.get(key)?.trim();
    if (v) out[key] = v;
  }
  return out;
}

function parseJson(raw: string | null): Attribution {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw) as Attribution;
    const out: Attribution = {};
    for (const key of ATTRIBUTION_KEYS) {
      const v = parsed[key];
      if (typeof v === "string" && v.trim()) out[key] = v.trim();
    }
    return out;
  } catch {
    return {};
  }
}

function readCookie(): Attribution {
  if (typeof document === "undefined") return {};
  const match = document.cookie
    .split(";")
    .map((c) => c.trim())
    .find((c) => c.startsWith(`${COOKIE_KEY}=`));
  if (!match) return {};
  try {
    return parseJson(decodeURIComponent(match.slice(COOKIE_KEY.length + 1)));
  } catch {
    return {};
  }
}

function writeCookie(attr: Attribution): void {
  if (typeof document === "undefined" || Object.keys(attr).length === 0) return;
  const maxAge = COOKIE_DAYS * 24 * 60 * 60;
  document.cookie = `${COOKIE_KEY}=${encodeURIComponent(JSON.stringify(attr))}; Max-Age=${maxAge}; Path=/; SameSite=Lax`;
}

function merge(a: Attribution, b: Attribution): Attribution {
  return { ...a, ...b };
}

/** Capture URL params; keep first-touch in cookie only with consent. */
export function captureAttribution(search = typeof window !== "undefined" ? window.location.search : ""): Attribution {
  const fromUrl = fromSearch(search);
  let session = parseJson(
    typeof sessionStorage !== "undefined" ? sessionStorage.getItem(SESSION_KEY) : null,
  );
  session = merge(session, fromUrl);
  try {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
  } catch {
    /* ignore */
  }

  if (readConsent()) {
    const cookie = readCookie();
    if (Object.keys(cookie).length === 0 && Object.keys(session).length > 0) {
      writeCookie(session);
      return session;
    }
    // First-touch: cookie keys win; fresh URL params fill gaps only.
    return merge(fromUrl, cookie);
  }

  return session;
}

export function attributionToAnswers(attr: Attribution): Record<string, string> {
  const out: Record<string, string> = {};
  for (const key of ATTRIBUTION_KEYS) {
    const v = attr[key];
    if (v) out[key] = v;
  }
  return out;
}
