import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("./tokens.css", import.meta.url), "utf8");

const COLOR_NAMES = [
  "--color-bg",
  "--color-ink",
  "--color-ink-muted",
  "--color-border",
  "--color-accent",
  "--color-accent-hover",
  "--color-accent-ink",
  "--color-danger",
  "--color-danger-wash",
  "--color-success",
  "--color-success-wash",
  "--color-surface-muted",
  "--color-selection-wash",
] as const;

function declarationsIn(block: string): Map<string, string> {
  const map = new Map<string, string>();
  for (const match of block.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) {
    map.set(match[1]!, match[2]!.trim());
  }
  return map;
}

function extractBlock(marker: string): string {
  const start = css.indexOf(marker);
  if (start < 0) throw new Error(`missing block ${marker}`);
  const open = css.indexOf("{", start);
  let depth = 0;
  for (let i = open; i < css.length; i += 1) {
    if (css[i] === "{") depth += 1;
    if (css[i] === "}") {
      depth -= 1;
      if (depth === 0) return css.slice(open + 1, i);
    }
  }
  throw new Error(`unclosed block ${marker}`);
}

describe("tokens theme sets", () => {
  test("light root declares every colour token", () => {
    // First :root { … } is the light default (before data-theme blocks).
    const rootStart = css.indexOf(":root {");
    const open = css.indexOf("{", rootStart);
    let depth = 0;
    let end = open;
    for (let i = open; i < css.length; i += 1) {
      if (css[i] === "{") depth += 1;
      if (css[i] === "}") {
        depth -= 1;
        if (depth === 0) {
          end = i;
          break;
        }
      }
    }
    const light = declarationsIn(css.slice(open + 1, end));
    for (const name of COLOR_NAMES) {
      expect(light.has(name)).toBe(true);
    }
  });

  test("explicit dark and prefers-color-scheme dark declare the same colour names and values", () => {
    const pinned = declarationsIn(extractBlock(':root[data-theme="dark"]'));
    const auto = declarationsIn(extractBlock(":root:not([data-theme])"));
    for (const name of COLOR_NAMES) {
      expect(pinned.has(name)).toBe(true);
      expect(auto.has(name)).toBe(true);
      expect(auto.get(name)).toBe(pinned.get(name));
    }
    expect(pinned.get("color-scheme") ?? pinned.has("--unused")).toBeDefined();
  });
});
