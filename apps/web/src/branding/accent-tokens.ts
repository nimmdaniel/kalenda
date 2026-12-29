import { isHex } from "../admin/branding";

function srgb(ch: number): number {
  const c = ch / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

function luminance(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  const r = srgb((n >> 16) & 0xff);
  const g = srgb((n >> 8) & 0xff);
  const b = srgb(n & 0xff);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const l1 = luminance(a);
  const l2 = luminance(b);
  const hi = Math.max(l1, l2);
  const lo = Math.min(l1, l2);
  return (hi + 0.05) / (lo + 0.05);
}

export type AccentApplyResult = {
  accent: string;
  accentInk: string;
  accentHover: string;
  selectionWash: string;
  contrastRatio: number;
  contrastWarning: boolean;
};

export function applyAccentColor(primary: string): AccentApplyResult {
  const accent = isHex(primary) ? primary : "#b8956c";
  const onDark = "#f8f6f2";
  const onLight = "#1c1714";
  const ratioDark = contrast(accent, onDark);
  const ratioLight = contrast(accent, onLight);
  const accentInk = ratioDark >= ratioLight ? onDark : onLight;
  const contrastRatio = Math.max(ratioDark, ratioLight);
  return {
    accent,
    accentInk,
    accentHover: `color-mix(in srgb, ${accent} 82%, black)`,
    selectionWash: `color-mix(in srgb, ${accent} 35%, white)`,
    contrastRatio,
    contrastWarning: contrastRatio < 3,
  };
}

export function accentCssVars(primary: string): Record<string, string> {
  const t = applyAccentColor(primary);
  return {
    "--color-accent": t.accent,
    "--color-accent-ink": t.accentInk,
    "--color-accent-hover": t.accentHover,
    "--color-selection-wash": t.selectionWash,
  };
}