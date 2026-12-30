import { BookingApiError } from "./types";

// The public gateway checks Cloud Run and the local standby server-side.
// Never send guests straight to a stale database snapshot.
export const DEFAULT_FALLBACKS = [
  "https://termin.vitalos.at/dani",
  "mailto:kontakt@vitalos.at?subject=Terminanfrage",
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

/** Transport check only. The gateway handles HTTP errors and calendar readiness. */
export const reachable = async (target: string, timeoutMs = 4000): Promise<boolean> => {
  try {
    const { origin } = new URL(target);
    await fetch(`${origin}/anfrage`, {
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

  const dest = new URL(target);
  const path = "pathname" in location ? String(location.pathname) : "";
  const slug = /^\/b\/([a-z0-9-]+)\/?$/.exec(path)?.[1];
  if (slug && dest.hostname === "termin.vitalos.at" && dest.pathname === "/dani") {
    dest.pathname = ["erstgespraech", "gym-check", "advent-erstgespraech"].includes(slug)
      ? "/dani/" + slug
      : "/anfrage";
  }
  location.replace(dest.href);

  return true;
};
