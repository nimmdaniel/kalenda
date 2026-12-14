import { describe, expect, test } from "bun:test";

import { slugify } from "./slug";

describe("slugify", () => {
  test("folds German umlauts", () => {
    expect(slugify("Erstgespräch")).toBe("erstgespraech");
    expect(slugify("Übung für Größe")).toBe("uebung-fuer-groesse");
  });

  test("trims and collapses junk", () => {
    expect(slugify("  Personal Training 60 Min!  ")).toBe("personal-training-60-min");
  });

  test("empty stays empty", () => {
    expect(slugify("")).toBe("");
    expect(slugify("---")).toBe("");
  });
});
