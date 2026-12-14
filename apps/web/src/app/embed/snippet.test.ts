import { describe, expect, test } from "bun:test";

import { DEFAULT_EMBED } from "./types";
import { buildEmbedSrc, generateSnippet } from "./snippet";

const ctx = {
  origin: "https://book.example.com",
  primaryColor: "#b8956c",
  brandName: "Studio",
};

describe("generateSnippet", () => {
  test("inline includes iframe and hideHeader", () => {
    const html = generateSnippet(
      { ...DEFAULT_EMBED, kind: "inline", slug: "erstgespraech", hideHeader: true },
      ctx,
    );
    expect(html).toContain("<iframe");
    expect(html).toContain("/embed/erstgespraech");
    expect(html).toContain("hideHeader=1");
  });

  test("popup includes open button and modal", () => {
    const html = generateSnippet(
      { ...DEFAULT_EMBED, kind: "popup", slug: "x", buttonText: "Buchen" },
      ctx,
    );
    expect(html).toContain("kalenda-open");
    expect(html).toContain("kalenda-modal");
    expect(html).toContain("Buchen");
  });

  test("floating uses fab id", () => {
    const html = generateSnippet(
      { ...DEFAULT_EMBED, kind: "floating", slug: "x" },
      ctx,
    );
    expect(html).toContain("kalenda-fab");
    expect(html).toContain("position:fixed");
  });
});

describe("buildEmbedSrc", () => {
  test("encodes slug and primary", () => {
    const src = buildEmbedSrc({ ...DEFAULT_EMBED, slug: "a b", theme: "dark" }, ctx);
    expect(src).toContain("/embed/a%20b");
    expect(src).toContain("theme=dark");
    expect(src).toContain("primary=b8956c");
  });
});
