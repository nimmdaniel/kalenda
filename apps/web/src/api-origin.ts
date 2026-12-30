/**
 * Origin (or empty same-origin) for API fetches. Paths in the app already start with `/api`.
 *
 * Accepts both `https://host` and legacy `https://host/api` so a production env that still
 * carries a trailing `/api` does not become `/api/api/...`. Local default is empty: Vite
 * proxies `/api` to the FastAPI process on :3000.
 */
export function apiOrigin(raw: string): string {
  return raw.replace(/\/+$/u, "").replace(/\/api$/u, "");
}
