import { createReadStream, statSync } from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import { extname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

import type { Connect, Plugin } from "vite";

/**
 * Dev-only mounts for the two static booking surfaces. Quiet Desk stays on `/`.
 * Nitro renders every path that has no mounted middleware, so these prefixes
 * have to be mounted or `/frontend` becomes an app route. The build never
 * calls `configureServer`, so production does not serve these folders.
 */
export const DEV_STATIC_UIS = [
  {
    prefix: "/frontend2",
    root: fileURLToPath(new URL("../../../frontend2/", import.meta.url)),
  },
  {
    prefix: "/frontend",
    root: fileURLToPath(new URL("../../../frontend/", import.meta.url)),
  },
] as const;

const TYPES: Record<string, string> = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".svg": "image/svg+xml",
  ".txt": "text/plain; charset=utf-8",
};

type ConnectReq = IncomingMessage & { originalUrl?: string };

/** A file inside `root` for this URL path, or null when the path leaves the root. */
export function resolveStaticFile(root: string, urlPath: string): string | null {
  const pathOnly = urlPath.split("?")[0] ?? "";
  let decoded: string;
  try {
    decoded = decodeURIComponent(pathOnly);
  } catch {
    return null;
  }
  if (decoded.includes("\0")) return null;

  const rootReal = resolve(root);
  const withSlash = decoded.startsWith("/") ? decoded : `/${decoded}`;
  const segments = withSlash.split("/").filter((segment) => segment !== "");
  if (segments.some((segment) => segment === "." || segment === ".." || segment.startsWith("."))) {
    return null;
  }

  const full = resolve(rootReal, ...segments);
  if (full !== rootReal && !full.startsWith(`${rootReal}${sep}`)) return null;
  return full;
}

function contentType(file: string): string {
  return TYPES[extname(file).toLowerCase()] ?? "application/octet-stream";
}

function serveMount(prefix: string, root: string): Connect.NextHandleFunction {
  return (req, res, next) => {
    if (req.method !== "GET" && req.method !== "HEAD") {
      next();
      return;
    }

    const original = (req as ConnectReq).originalUrl ?? req.url ?? "";
    const queryAt = original.indexOf("?");
    const pathOnly = queryAt === -1 ? original : original.slice(0, queryAt);
    const query = queryAt === -1 ? "" : original.slice(queryAt);
    if (pathOnly === prefix) {
      res.statusCode = 302;
      res.setHeader("Location", `${prefix}/${query}`);
      res.end();
      return;
    }

    const raw = (req.url ?? "/").split("?")[0] || "/";
    const target = raw === "/" ? "/index.html" : raw;
    const file = resolveStaticFile(root, target);
    if (!file) {
      res.statusCode = 404;
      res.setHeader("Content-Type", "text/plain; charset=utf-8");
      res.end("Not found");
      return;
    }

    let info: ReturnType<typeof statSync>;
    try {
      info = statSync(file);
    } catch {
      res.statusCode = 404;
      res.setHeader("Content-Type", "text/plain; charset=utf-8");
      res.end("Not found");
      return;
    }
    if (!info.isFile()) {
      res.statusCode = 404;
      res.setHeader("Content-Type", "text/plain; charset=utf-8");
      res.end("Not found");
      return;
    }

    res.statusCode = 200;
    res.setHeader("Content-Type", contentType(file));
    res.setHeader("Cache-Control", "no-cache");
    if (req.method === "HEAD") {
      res.end();
      return;
    }
    const stream = createReadStream(file);
    stream.on("error", () => {
      if (!res.headersSent) {
        res.statusCode = 500;
        res.end();
        return;
      }
      res.destroy();
    });
    stream.pipe(res as ServerResponse);
  };
}

const devStaticUis: Plugin = {
  name: "dev-static-uis",
  configureServer(server) {
    for (const ui of DEV_STATIC_UIS) {
      server.middlewares.use(ui.prefix, serveMount(ui.prefix, ui.root));
    }
  },
};

export default devStaticUis;
