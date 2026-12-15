import { Link } from "@tanstack/react-router";

import { formatDuration, formatPrice } from "./format";

type Props = {
  slug?: string;
  title?: string;
  durationMinutes?: number | null;
  priceCents?: number | null;
};

/** One quiet next step after a free booking. No second action. */
export function FollowUpOffer({ slug, title, durationMinutes, priceCents }: Props) {
  if (!slug || !title) return null;
  const price = formatPrice(priceCents);
  const facts = [durationMinutes ? formatDuration(durationMinutes) : null, price].filter(Boolean).join(", ");

  return (
    <section className="kalenda-panel kalenda-stack-sm">
      <p className="kalenda-muted">Weiter</p>
      <p className="kalenda-body">
        {title}
        {facts ? `, ${facts}` : ""}.
      </p>
      <Link to="/daniel/$slug" params={{ slug }} className="kalenda-btn kalenda-btn-primary">
        {title} ansehen
      </Link>
    </section>
  );
}
