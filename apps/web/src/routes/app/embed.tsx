import { createFileRoute } from "@tanstack/react-router";

import { EmbedPage } from "../../app/embed/EmbedPage";

export const Route = createFileRoute("/app/embed")({
  component: EmbedPage,
});
