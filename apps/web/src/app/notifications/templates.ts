import type { TemplateVars } from "./types";

const VAR_RE = /\{\{\s*([a-z_]+)\s*\}\}/gi;

/** Replace {{var}} placeholders; unknown keys stay as-is. */
export function renderTemplate(text: string, vars: TemplateVars): string {
  return text.replace(VAR_RE, (_full, key: string) => {
    const k = key.toLowerCase() as keyof TemplateVars;
    if (k in vars) return vars[k];
    return `{{${key}}}`;
  });
}

/** Very light markdown → HTML for preview (bold, paragraphs, line breaks). */
export function previewToHtml(rendered: string): string {
  const escaped = rendered
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
  const withBold = escaped.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
  return withBold
    .split(/\n{2,}/)
    .map((block) => `<p>${block.replace(/\n/g, "<br />")}</p>`)
    .join("");
}

export function formatReminderLabel(minutesBefore: number): string {
  if (minutesBefore === 1440) return "24h vorher";
  if (minutesBefore === 60) return "1h vorher";
  if (minutesBefore === 30) return "30min vorher";
  if (minutesBefore % 1440 === 0) {
    const d = minutesBefore / 1440;
    return `${d} Tag${d === 1 ? "" : "e"} vorher`;
  }
  if (minutesBefore % 60 === 0) {
    const h = minutesBefore / 60;
    return `${h} Std. vorher`;
  }
  return `${minutesBefore} Min. vorher`;
}
