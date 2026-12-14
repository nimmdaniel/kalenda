import { useCallback, useEffect, useState } from "react";

import { useAuth } from "../../auth/AuthProvider";
import { ScopeFilter } from "../team/ScopeFilter";
import type { ScopeMode } from "../team/ownership";
import { AddCalendarModal } from "./AddCalendarModal";
import {
  connectionsForUser,
  disconnectConnection,
  updateConnection,
} from "./store";
import {
  PROVIDER_LABELS,
  type CalendarConnection,
  type ConnectionStatus,
} from "./types";


function statusClass(status: ConnectionStatus): string {
  if (status === "connected") return "kalenda-status kalenda-status-ok";
  if (status === "syncing") return "kalenda-status kalenda-status-warn";
  return "kalenda-status kalenda-status-danger";
}

function statusLabel(status: ConnectionStatus): string {
  if (status === "connected") return "Connected";
  if (status === "syncing") return "Syncing";
  return "Error";
}

function formatSync(iso: string | null): string {
  if (!iso) return "Noch nie";
  try {
    return new Intl.DateTimeFormat("de-AT", {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function ConnectionsPage() {
  const { user } = useAuth();
  const [list, setList] = useState<CalendarConnection[]>([]);
  const [scope, setScope] = useState<ScopeMode>("mine");
  const [modalOpen, setModalOpen] = useState(false);
  const [confirmId, setConfirmId] = useState<string | null>(null);

  const refresh = useCallback(() => {
    if (!user) {
      setList([]);
      return;
    }
    setList(
      connectionsForUser(user.id, {
        role: user.role,
        mode: scope,
      }),
    );
  }, [user, scope]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  function onDisconnect(id: string) {
    disconnectConnection(id);
    setConfirmId(null);
    refresh();
  }

  return (
    <div className="kalenda-stack">
      <header className="kalenda-row" style={{ justifyContent: "space-between", flexWrap: "wrap", gap: "0.75rem" }}>
        <div className="kalenda-stack-sm">
          <h2 className="kalenda-title">Calendar Connections</h2>
          <p className="kalenda-muted">
            Bestehende Kalender verbinden — Belegung blockiert Doppelbuchungen. Sync ist Mock;
            Passwörter werden nicht gespeichert. Pro Host getrennt (Multi-User Light).
          </p>
        </div>
        <button
          type="button"
          className="kalenda-btn kalenda-btn-primary"
          onClick={() => setModalOpen(true)}
        >
          + Add Calendar
        </button>
      </header>

      {user ? <ScopeFilter role={user.role} mode={scope} onChange={setScope} /> : null}

      <p className="kalenda-body">
        Events in Kalendern mit aktivem Konflikt-Check blockieren freie Slots auf der öffentlichen
        Buchungsseite.
      </p>


      {list.length === 0 ? (
        <div className="kalenda-panel-muted kalenda-stack" role="status">
          <h3 className="kalenda-title">Noch kein Kalender verbunden</h3>
          <p className="kalenda-muted">
            Verbinde Google, Outlook oder CalDAV/Nextcloud — dann siehst du hier Status und kannst
            Konfliktprüfung einschalten. Ohne Verbindung bleibt die Buchungsseite nur bei
            Kalenda-interner Verfügbarkeit.
          </p>
          <button
            type="button"
            className="kalenda-btn kalenda-btn-primary"
            onClick={() => setModalOpen(true)}
          >
            + Add Calendar
          </button>
        </div>
      ) : (
        <ul className="kalenda-stack" style={{ listStyle: "none", padding: 0, margin: 0 }}>
          {list.map((c) => (
            <li key={c.id} className="kalenda-panel kalenda-stack">
              <div
                className="kalenda-row"
                style={{ justifyContent: "space-between", flexWrap: "wrap", gap: "0.5rem" }}
              >
                <div className="kalenda-stack-sm">
                  <h3 className="kalenda-title">{c.name}</h3>
                  <p className="kalenda-muted">
                    {PROVIDER_LABELS[c.provider]}
                    {c.username ? ` · ${c.username}` : ""}
                    {c.serverUrl ? (
                      <>
                        <br />
                        <code className="kalenda-token">{c.serverUrl}</code>
                      </>
                    ) : null}
                  </p>
                </div>
                <span className={statusClass(c.status)}>{statusLabel(c.status)}</span>
              </div>

              <dl className="kalenda-conn-meta">
                <div>
                  <dt>Letzte Sync</dt>
                  <dd>{formatSync(c.lastSyncAt)}</dd>
                </div>
                <div>
                  <dt>Kalender</dt>
                  <dd>
                    {c.selectedCalendars
                      .map(
                        (id) => c.availableCalendars.find((a) => a.id === id)?.name ?? id,
                      )
                      .join(", ") || "—"}
                  </dd>
                </div>
              </dl>

              {c.lastError ? (
                <p className="kalenda-error" role="alert">
                  Letzter Fehler: {c.lastError}
                </p>
              ) : null}

              <label className="kalenda-row" style={{ gap: "0.75rem", alignItems: "flex-start" }}>
                <input
                  type="checkbox"
                  checked={c.useForConflictCheck}
                  onChange={(e) => {
                    updateConnection(c.id, { useForConflictCheck: e.target.checked });
                    refresh();

                  }}
                />
                <span className="kalenda-stack-sm">
                  <span className="kalenda-body">Use for conflict checking</span>
                  <span className="kalenda-muted">
                    Events in diesem Kalender blockieren Buchungen auf der öffentlichen Seite.
                  </span>
                </span>
              </label>

              {c.availableCalendars.length > 1 ? (
                <fieldset className="kalenda-stack-sm" style={{ border: 0, padding: 0, margin: 0 }}>
                  <legend className="kalenda-label">Kalender im Account</legend>
                  {c.availableCalendars.map((cal) => {
                    const checked = c.selectedCalendars.includes(cal.id);
                    return (
                      <label key={cal.id} className="kalenda-row" style={{ gap: "0.75rem" }}>
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => {
                            const next = checked
                              ? c.selectedCalendars.filter((id) => id !== cal.id)
                              : [...c.selectedCalendars, cal.id];
                            updateConnection(c.id, { selectedCalendars: next });
                            refresh();

                          }}
                        />
                        <span className="kalenda-body">{cal.name}</span>
                      </label>
                    );
                  })}
                </fieldset>
              ) : null}

              <div className="kalenda-row" style={{ gap: "0.5rem", flexWrap: "wrap" }}>
                {confirmId === c.id ? (
                  <>
                    <span className="kalenda-muted">Wirklich trennen?</span>
                    <button
                      type="button"
                      className="kalenda-btn kalenda-btn-primary"
                      onClick={() => onDisconnect(c.id)}
                    >
                      Trennen
                    </button>
                    <button
                      type="button"
                      className="kalenda-btn kalenda-btn-secondary"
                      onClick={() => setConfirmId(null)}
                    >
                      Abbrechen
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    className="kalenda-btn kalenda-btn-secondary"
                    onClick={() => setConfirmId(c.id)}
                  >
                    Disconnect
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      <AddCalendarModal
        open={modalOpen}
        ownerUserId={user?.id}
        onClose={() => setModalOpen(false)}
        onAdded={() => {
          refresh();
          setModalOpen(false);
        }}
      />
    </div>
  );
}

