import { BookingApiError } from "./types";

/**
 * When kalenda's own API is down (5xx or no answer), guests are sent to another booking page:
 * first the local opencalendar behind the Tailscale funnel, then opencalendar on Cloud Run
 * (termin.vitalos.at). `VITE_FALLBACK_URLS` (comma separated, in this order) overrides the list.
 * The last target is used without a probe, so a guest always lands somewhere.
 */
export const DEFAULT_FALLBACKS = [
  "https://ideapad.tail7a15d6.ts.net:10000/dani",
  "https://termin.vitalos.at/dani",
];

/** A guest who opened the page with `?nofallback` stays here (for testing the error screen). */
const OPT_OUT = "nofallback";

export const fallbackTargets = (raw: string | undefined = import.meta.env.VITE_FALLBACK_URLS): string[] => {
  const listed = (raw ?? "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

  return listed.length > 0 ? listed : DEFAULT_FALLBACKS;
};

/** Only an unreachable or failing server justifies leaving; a 4xx is the guest's own request. */
export const isOutage = (error: unknown): boolean =>
  error instanceof BookingApiError ? error.status >= 500 : true;

/** True when the target answers at all. `no-cors` hides the status, so only a dead host fails. */
export const reachable = async (target: string, timeoutMs = 4000): Promise<boolean> => {
  try {
    const { origin } = new URL(target);
    await fetch(`${origin}/api/health`, {
      mode: "no-cors",
      cache: "no-store",
      signal: AbortSignal.timeout(timeoutMs),
    });

    return true;
  } catch {
    return false;
  }
};

/** The first target that answers; the last one is returned unprobed. Targets on this host are skipped. */
export const pickFallback = async (
  targets: string[],
  currentHost: string,
  probe: (target: string) => Promise<boolean> = reachable
): Promise<string | null> => {
  const candidates = targets.filter((target) => new URL(target).host !== currentHost);

  for (const [index, target] of candidates.entries()) {
    if (index === candidates.length - 1 || (await probe(target))) return target;
  }

  return null;
};

/** Sends the guest to the first working fallback. Returns whether it left. */
export const goToFallback = async (
  error: unknown,
  location: Pick<Location, "host" | "search" | "replace"> = window.location
): Promise<boolean> => {
  if (!isOutage(error) || new URLSearchParams(location.search).has(OPT_OUT)) return false;

  const target = await pickFallback(fallbackTargets(), location.host);
  if (target === null) return false;

  location.replace(target);

  return true;
};
