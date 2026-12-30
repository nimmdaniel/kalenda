import { describe, expect, test } from "bun:test";

import { apiOrigin } from "./api-origin";

describe("apiOrigin", () => {
  test("empty stays empty (same-origin / Vite proxy)", () => {
    expect(apiOrigin("")).toBe("");
  });

  test("strips trailing slash and trailing /api", () => {
    expect(apiOrigin("http://127.0.0.1:3000/")).toBe("http://127.0.0.1:3000");
    expect(apiOrigin("https://kalenda-dev.vercel.app/api")).toBe(
      "https://kalenda-dev.vercel.app",
    );
    expect(apiOrigin("https://kalenda-dev.vercel.app/api/")).toBe(
      "https://kalenda-dev.vercel.app",
    );
  });

  test("keeps a bare origin", () => {
    expect(apiOrigin("https://kalenda-dev.vercel.app")).toBe(
      "https://kalenda-dev.vercel.app",
    );
  });
});
