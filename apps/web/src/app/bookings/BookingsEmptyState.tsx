import { Link } from "@tanstack/react-router";
import { useCallback } from "react";
import { toast } from "sonner";

import { bookingUrl } from "../../admin/defaults";

type Props = {
  /** First active event-type slug for a concrete booking link; falls back to public catalog. */
  primarySlug: string | null;
};

export function BookingsEmptyState({ primarySlug }: Props) {
  const shareUrl =
    primarySlug && typeof window !== "undefined"
      ? bookingUrl(primarySlug)
      : typeof window !== "undefined"
        ? `${window.location.origin}/`
        : "/";

  const copy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      toast.success("Link kopiert");
    } catch {
      window.prompt("Buchungslink kopieren:", shareUrl);
    }
  }, [shareUrl]);

  return (
    <div className="kalenda-panel kalenda-stack-sm kalenda-bookings-empty">
      <p className="kalenda-title">Noch keine Termine</p>
      <p className="kalenda-body">
        Teile deinen Buchungslink — Gäste können direkt einen Slot buchen.
      </p>
      {primarySlug ? (
        <p className="kalenda-muted kalenda-token">{shareUrl}</p>
      ) : (
        <p className="kalenda-muted">
          Lege zuerst einen{" "}
          <Link to="/app/event-types" className="kalenda-link">
            Event Type
          </Link>{" "}
          an.
        </p>
      )}
      <div className="kalenda-row">
        <button
          type="button"
          className="kalenda-btn kalenda-btn-primary"
          onClick={() => void copy()}
          disabled={!primarySlug}
        >
          Buchungslink kopieren
        </button>
        <Link to="/app/event-types" className="kalenda-btn kalenda-btn-ghost">
          Event-Typen öffnen
        </Link>
      </div>
    </div>
  );
}