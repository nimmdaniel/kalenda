import { createFileRoute } from "@tanstack/react-router";

import { BrandingSettingsPage } from "../../../app/branding/BrandingSettingsPage";

export const Route = createFileRoute("/app/settings/branding")({
  component: BrandingSettingsPage,
});
