export type EmbedKind = "inline" | "popup" | "floating";

export type EmbedTheme = "light" | "dark" | "auto";

export type EmbedConfig = {
  kind: EmbedKind;
  /** Empty = host picks slug in generator; required in snippet. */
  slug: string;
  width: string;
  height: string;
  theme: EmbedTheme;
  hideHeader: boolean;
  buttonText: string;
  /** Hex override; empty = use branding primary. */
  buttonColor: string;
  borderRadius: string;
};

export const DEFAULT_EMBED: EmbedConfig = {
  kind: "inline",
  slug: "",
  width: "100%",
  height: "700px",
  theme: "auto",
  hideHeader: true,
  buttonText: "Termin buchen",
  buttonColor: "",
  borderRadius: "0.5rem",
};
