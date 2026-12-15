export type HostBrandingPublic = {
  display_name: string;
  subtitle: string;
  logo_url: string;
  accent_color: string;
  privacy_url: string;
  imprint_url: string;
  footer_text: string;
};

export type GuestChrome = {
  name: string;
  subtitle: string;
  logoUrl: string;
  accentColor: string;
  privacyUrl: string;
  imprintUrl: string;
  footerText: string;
  showPoweredBy: boolean;
};

export function chromeFromHost(b: HostBrandingPublic, envName?: string): GuestChrome {
  return {
    name: b.display_name?.trim() || envName || "kalenda",
    subtitle: b.subtitle?.trim() || "",
    logoUrl: b.logo_url?.trim() || "",
    accentColor: b.accent_color?.trim() || "#b8956c",
    privacyUrl: b.privacy_url?.trim() || "",
    imprintUrl: b.imprint_url?.trim() || "",
    footerText: b.footer_text?.trim() || "",
    showPoweredBy: true,
  };
}