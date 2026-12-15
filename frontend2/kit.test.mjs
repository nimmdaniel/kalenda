import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const root = path.dirname(fileURLToPath(import.meta.url));
const tokensCss = readFileSync(path.join(root, "css/tokens.css"), "utf8");
const kit = readFileSync(path.join(root, "css/kit.css"), "utf8");
const html = readFileSync(path.join(root, "index.html"), "utf8");
const favicon = readFileSync(path.join(root, "favicon.svg"), "utf8");
const colorPy = "/home/alpha/.claude/skills/ui-design/scripts/color.py";

const required = [
  "--color-paper", "--color-sheet", "--color-ink", "--color-ink-soft",
  "--color-line-control", "--color-cover", "--color-on-cover", "--color-on-cover-soft",
  "--color-accent", "--color-accent-hover", "--color-on-accent", "--color-accent-wash",
  "--color-success", "--color-success-wash", "--color-danger", "--color-danger-wash",
  "--font-display", "--font-ui",
  "--text-display", "--text-display-lh", "--text-body", "--text-body-lh",
  "--weight-regular", "--weight-display", "--weight-strong",
  "--space-1", "--space-2", "--space-4", "--space-6",
  "--radius-control", "--radius-panel",
  "--shadow-rest", "--shadow-lift", "--shadow-dialog",
  "--duration-fast", "--duration-med", "--ease",
  "--control-h", "--hit-min", "--icon-size", "--icon-stroke",
  "--z-grain", "--z-content", "--z-menu", "--z-dialog",
];

function token(name) {
  const match = tokensCss.match(new RegExp(`${name}\\s*:\\s*([^;]+);`));
  if (!match) throw new Error(`missing token ${name}`);
  return match[1].trim();
}

function contrast(fg, bg) {
  const out = execFileSync("python", [colorPy, "--pairs", `${fg}/${bg}`], { encoding: "utf8" });
  return Number(out.match(/([\d.]+):1/)[1]);
}

function hue(hex) {
  const out = execFileSync("python", [colorPy, hex], { encoding: "utf8" });
  const match = out.match(/hue\s+(-|[\d.]+)/);
  if (!match || match[1] === "-") return null;
  return Number(match[1]);
}

function hueDelta(a, b) {
  const d = Math.abs(a - b);
  return Math.min(d, 360 - d);
}

test("required tokens exist", () => {
  for (const name of required) token(name);
});

test("kit.css holds no colour literals", () => {
  const stripped = kit.replace(/\/\*[\s\S]*?\*\//g, "");
  if (/#[0-9a-fA-F]{3,8}\b/.test(stripped)) throw new Error("hex in kit.css");
  if (/\brgba?\(|\bhsla?\(/.test(stripped)) throw new Error("rgb/hsl in kit.css");
});

test("screen root wraps and does not truncate", () => {
  if (!/\.kal\s*\{[^}]*overflow-wrap:\s*anywhere/.test(kit)) {
    throw new Error("missing overflow-wrap on .kal");
  }
  if (/text-overflow\s*:|line-clamp\s*:|-webkit-line-clamp/.test(kit)) {
    throw new Error("truncation in kit.css");
  }
});

test("nowrap only on machine text", () => {
  const allowed = new Set([".kal-num", ".kal-time", ".kal-status"]);
  const css = kit.replace(/\/\*[\s\S]*?\*\//g, "");
  for (const match of css.matchAll(/([^{}]+)\{([^{}]+)\}/g)) {
    if (!/white-space:\s*nowrap/.test(match[2])) continue;
    const parts = match[1].split(",").map((part) => part.trim().split(/\s+/)[0]);
    for (const part of parts) {
      if (!allowed.has(part)) throw new Error(`nowrap not allowed on ${part}`);
    }
  }
});

test("dialog is centred and resets text", () => {
  const block = kit.match(/\.kal-dialog\s*\{([^}]+)\}/)[1];
  if (!/margin:\s*auto/.test(block)) throw new Error("dialog margin");
  if (!/text-align:\s*start/.test(block)) throw new Error("dialog text-align");
  if (!/white-space:\s*normal/.test(block)) throw new Error("dialog white-space");
});

test("contrast floors", () => {
  const pairs = [
    ["--color-ink", "--color-paper", 4.5],
    ["--color-ink", "--color-sheet", 4.5],
    ["--color-ink-soft", "--color-paper", 4.5],
    ["--color-ink-soft", "--color-sheet", 4.5],
    ["--color-on-accent", "--color-accent", 4.5],
    ["--color-on-accent", "--color-accent-hover", 4.5],
    ["--color-on-cover", "--color-cover", 4.5],
    ["--color-on-cover-soft", "--color-cover", 4.5],
    ["--color-line-control", "--color-sheet", 3],
    ["--color-accent", "--color-sheet", 3],
    ["--color-success", "--color-success-wash", 4.5],
    ["--color-danger", "--color-danger-wash", 4.5],
    ["--color-danger", "--color-sheet", 4.5],
  ];
  for (const [fg, bg, min] of pairs) {
    const ratio = contrast(token(fg), token(bg));
    if (ratio < min) throw new Error(`${fg} on ${bg} is ${ratio}:1`);
  }
});

test("washes stay on hue and accent is not a state colour", () => {
  const pairs = [
    ["--color-accent", "--color-accent-wash"],
    ["--color-accent", "--color-accent-hover"],
    ["--color-success", "--color-success-wash"],
    ["--color-danger", "--color-danger-wash"],
  ];
  for (const [base, wash] of pairs) {
    const delta = hueDelta(hue(token(base)), hue(token(wash)));
    if (delta > 8) throw new Error(`${base} vs ${wash} hue Δ ${delta}`);
  }
  const accent = hue(token("--color-accent"));
  if (hueDelta(accent, hue(token("--color-success"))) < 20) throw new Error("accent near success");
  if (hueDelta(accent, hue(token("--color-danger"))) < 20) throw new Error("accent near danger");
});

function decls(css) {
  const map = new Map();
  const stripped = css.replace(/\/\*[\s\S]*?\*\//g, "");
  for (const match of stripped.matchAll(/(--[a-z0-9-]+)\s*:\s*([^;]+);/g)) {
    map.set(match[1], match[2].trim());
  }
  return map;
}

const themeDir = path.join(root, "themes");
const themeFiles = readdirSync(themeDir).filter((name) => name.endsWith(".css") && !name.startsWith("_"));
const brandKeys = [
  "--color-paper", "--color-sheet", "--color-ink", "--color-ink-soft",
  "--color-line-control", "--color-cover", "--color-on-cover", "--color-on-cover-soft",
  "--color-accent", "--color-accent-hover", "--color-on-accent", "--color-accent-wash",
  "--font-display", "--font-ui",
];

test("each theme clears contrast and stays off the state hues", () => {
  const base = decls(tokensCss);
  const success = base.get("--color-success");
  const danger = base.get("--color-danger");
  const floors = [
    ["--color-ink", "--color-paper", 4.5],
    ["--color-ink", "--color-sheet", 4.5],
    ["--color-ink-soft", "--color-paper", 4.5],
    ["--color-ink-soft", "--color-sheet", 4.5],
    ["--color-on-accent", "--color-accent", 4.5],
    ["--color-on-accent", "--color-accent-hover", 4.5],
    ["--color-on-cover", "--color-cover", 4.5],
    ["--color-on-cover-soft", "--color-cover", 4.5],
    ["--color-line-control", "--color-sheet", 3],
    ["--color-accent", "--color-sheet", 3],
  ];
  for (const file of themeFiles) {
    const css = readFileSync(path.join(themeDir, file), "utf8");
    if (/--color-success\s*:|--color-danger\s*:/.test(css)) {
      throw new Error(`${file} overrides a state colour`);
    }
    const own = decls(css);
    const get = (name) => {
      const value = own.get(name);
      if (!value) throw new Error(`${file} missing ${name}`);
      return value;
    };
    for (const name of brandKeys) get(name);
    for (const [fg, bg, min] of floors) {
      const ratio = contrast(get(fg), get(bg));
      if (ratio < min) throw new Error(`${file} ${fg} on ${bg} is ${ratio}:1`);
    }
    const accent = hue(get("--color-accent"));
    const washDelta = hueDelta(accent, hue(get("--color-accent-wash")));
    const hoverDelta = hueDelta(accent, hue(get("--color-accent-hover")));
    if (washDelta > 8) throw new Error(`${file} wash hue Δ ${washDelta}`);
    if (hoverDelta > 8) throw new Error(`${file} hover hue Δ ${hoverDelta}`);
    if (hueDelta(accent, hue(success)) < 20) throw new Error(`${file} accent near success`);
    if (hueDelta(accent, hue(danger)) < 20) throw new Error(`${file} accent near danger`);
  }
});

test("theme files match the registry", () => {
  const registry = readFileSync(path.join(themeDir, "registry.js"), "utf8");
  const ids = [...registry.matchAll(/id:\s*"([a-z0-9-]+)",\s*\n\s*label:/g)].map((match) => match[1]).sort();
  const files = themeFiles.map((name) => name.replace(/\.css$/, "")).sort();
  if (ids.join() !== files.join()) throw new Error(`registry ${ids} vs files ${files}`);
  const htmlThemes = [...html.matchAll(/themes\/([a-z0-9-]+)\.css/g)].map((match) => match[1]).sort();
  if (htmlThemes.join() !== files.join()) throw new Error(`index ${htmlThemes} vs files ${files}`);
});

test("theme-color and favicon mirror tokens", () => {
  const paper = token("--color-paper");
  const cover = token("--color-cover");
  const accent = token("--color-accent");
  if (!html.includes(`content="${paper}"`)) throw new Error("theme-color");
  if (!favicon.includes(`fill="${cover}"`)) throw new Error("favicon cover");
  if (!favicon.includes(`fill="${accent}"`)) throw new Error("favicon accent");
});
