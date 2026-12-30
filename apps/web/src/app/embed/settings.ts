import { DEFAULT_EMBED, type EmbedConfig } from "./types";

const KEY = "kalenda_embed_settings";

export function loadEmbedConfig(): EmbedConfig {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...DEFAULT_EMBED };
    const parsed = JSON.parse(raw) as Partial<EmbedConfig>;
    return normalizeEmbedConfig(parsed);
  } catch {
    return { ...DEFAULT_EMBED };
  }
}

export function saveEmbedConfig(config: EmbedConfig): void {
  localStorage.setItem(KEY, JSON.stringify(normalizeEmbedConfig(config)));
}

export function normalizeEmbedConfig(partial: Partial<EmbedConfig>): EmbedConfig {
  const kind =
    partial.kind === "popup" || partial.kind === "floating" || partial.kind === "inline"
      ? partial.kind
      : DEFAULT_EMBED.kind;
  const theme =
    partial.theme === "light" || partial.theme === "dark" || partial.theme === "auto"
      ? partial.theme
      : DEFAULT_EMBED.theme;
  return {
    kind,
    slug: typeof partial.slug === "string" ? partial.slug.trim() : "",
    width: partial.width?.trim() || DEFAULT_EMBED.width,
    height: partial.height?.trim() || DEFAULT_EMBED.height,
    theme,
    hideHeader: typeof partial.hideHeader === "boolean" ? partial.hideHeader : DEFAULT_EMBED.hideHeader,
    buttonText: partial.buttonText?.trim() || DEFAULT_EMBED.buttonText,
    buttonColor:
      typeof partial.buttonColor === "string" && /^#[0-9a-fA-F]{6}$/.test(partial.buttonColor)
        ? partial.buttonColor
        : "",
    borderRadius: partial.borderRadius?.trim() || DEFAULT_EMBED.borderRadius,
  };
}
