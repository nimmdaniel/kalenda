import { accentCssVars } from "./accent-tokens";

export function applyHostAccent(accentColor: string, root: HTMLElement = document.documentElement): void {
  const vars = accentCssVars(accentColor);
  for (const [key, value] of Object.entries(vars)) {
    root.style.setProperty(key, value);
  }
}