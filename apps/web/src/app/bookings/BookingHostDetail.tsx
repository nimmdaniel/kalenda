import { bookingUrl } from "../../admin/defaults";
import { icsDownloadUrl } from "../../booking/calendarExport";

import { channelLine } from "./channel";
import { formatBookingStart } from "./status";
import type { HostBooking } from "./types";

type Props = {
  booking: HostBooking;
  timeZone: string;
  onClose: () => void;
  onCancel: () => void;
  canCancel: boolean;
};

async function copyText(label: string, value: string) {
  try {
    await navigator.clipboard.writeText(value);
  } catch {
    window.prompt(`Kopieren: ${label}`, value);
  }
}

export function BookingHostDetail({
  booking: b,
  timeZone,
  onClose,
  onCancel,
  canCancel,
}: Props) {
  const channel = channelLine(b.answers);
  const confirmUrl =
    b.cancel_token && typeof window !== "undefined"
      ? `${window.location.origin}/booking/${encodeURIComponent(b.cancel_token)}`
      : null;

  return (
    <aside className="kalenda-host-sheet" role="dialog" aria-modal="true" aria-label="Buchungsdetail">
      <div className="kalenda-host-sheet-backdrop" onClick={onClose} aria-hidden />
      <div className="kalenda-host-sheet-panel kalenda-stack">
        <header className="kalenda-row kalenda-spread">
          <h2 className="kalenda-title">{b.event_type_title}</h2>
          <button type="button" className="kalenda-btn kalenda-btn-secondary" onClick={onClose}>
            Schließen
          </button>
        </header>

        <dl className="kalenda-confirm-facts">
          <div>
            <dt className="kalenda-muted">Start</dt>
            <dd>{formatBookingStart(b.start, timeZone)}</dd>
          </div>
          <div>
            <dt className="kalenda-muted">Ende</dt>
            <dd>{formatBookingStart(b.end, timeZone)}</dd>
          </div>
          <div>
            <dt className="kalenda-muted">Gast</dt>
            <dd>{b.guest_name}</dd>
          </div>
          <div>
            <dt className="kalenda-muted">E-Mail</dt>
            <dd className="kalenda-row">
              <span>{b.guest_email}</span>
              <button
                type="button"
                className="kalenda-btn kalenda-btn-secondary"
                onClick={() => void copyText("E-Mail", b.guest_email)}
              >
                Kopieren
              </button>
            </dd>
          </div>
          {b.guest_phone ? (
            <div>
              <dt className="kalenda-muted">Telefon</dt>
              <dd className="kalenda-row">
                <span>{b.guest_phone}</span>
                <button
                  type="button"
                  className="kalenda-btn kalenda-btn-secondary"
                  onClick={() => void copyText("Telefon", b.guest_phone!)}
                >
                  Kopieren
                </button>
              </dd>
            </div>
          ) : null}
          {channel ? (
            <div>
              <dt className="kalenda-muted">Kanal</dt>
              <dd>{channel}</dd>
            </div>
          ) : null}
          {b.guest_timezone ? (
            <div>
              <dt className="kalenda-muted">Gast-Zeitzone</dt>
              <dd>{b.guest_timezone}</dd>
            </div>
          ) : null}
          {b.video_url ? (
            <div>
              <dt className="kalenda-muted">Meeting</dt>
              <dd>
                <a href={b.video_url} target="_blank" rel="noreferrer">
                  {b.video_url}
                </a>
              </dd>
            </div>
          ) : null}
          <div>
            <dt className="kalenda-muted">Erstellt</dt>
            <dd>{formatBookingStart(b.created_at, timeZone)}</dd>
          </div>
        </dl>

        {b.follow_up_prompt && b.follow_up_slug ? (
          <p className="kalenda-row">
            <span className="kalenda-body">Folgeangebot anbieten: {b.follow_up_title}</span>
            <button
              type="button"
              className="kalenda-btn kalenda-btn-ghost"
              onClick={() => void copyText("Buchungslink", bookingUrl(b.follow_up_slug!))}
            >
              Link kopieren
            </button>
          </p>
        ) : null}

        {confirmUrl ? (
          <p className="kalenda-body">
            <a href={confirmUrl} target="_blank" rel="noreferrer">
              Bestätigungsseite öffnen
            </a>
            {b.cancel_token ? (
              <>
                {" · "}
                <a href={icsDownloadUrl(b.cancel_token)} download>
                  .ics herunterladen
                </a>
              </>
            ) : null}
          </p>
        ) : null}

        {canCancel ? (
          <button type="button" className="kalenda-btn kalenda-btn-danger" onClick={onCancel}>
            Termin absagen
          </button>
        ) : null}
      </div>
    </aside>
  );
}