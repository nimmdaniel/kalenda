import { Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";


import { listEventTypes } from "../../booking/data";
import type { EventTypePublic } from "../../booking/types";
import { defaultTemplates } from "./defaults";
import { TemplateEditor } from "./TemplateEditor";
import {
  ensureEventSettings,
  isEventNotificationsActive,
  loadNotifications,
  setEventEnabled,
  setGlobalEnabled,
  upsertEventSettings,
} from "./store";

import { formatReminderLabel } from "./templates";
import {
  NOTIFICATION_KIND_LABELS,
  REMINDER_PRESETS,
  type EventNotificationSettings,
  type NotificationKind,
  type NotificationsState,
  type ReminderConfig,
} from "./types";

type EventRow = { slug: string; title: string };

const KINDS: NotificationKind[] = [
  "confirmation",
  "reminder",
  "cancellation",
  "reschedule",
];

export function NotificationsPage() {
  const [state, setState] = useState<NotificationsState>(() => loadNotifications());
  const [events, setEvents] = useState<EventRow[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [openSlug, setOpenSlug] = useState<string | null>(null);
  const [templateKind, setTemplateKind] = useState<NotificationKind>("confirmation");
  const [customMinutes, setCustomMinutes] = useState("120");

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const res = await listEventTypes();
        if (cancelled) return;
        setEvents(res.data.map((e: EventTypePublic) => ({ slug: e.slug, title: e.title })));
        setLoadError(null);
      } catch (e) {
        if (cancelled) return;
        setEvents([]);
        setLoadError(e instanceof Error ? e.message : String(e));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const rows = events ?? [];

  function patchEvent(slug: string, patch: Partial<EventNotificationSettings>) {
    setState(upsertEventSettings(slug, patch));
  }

  function settingsFor(slug: string): EventNotificationSettings {
    return ensureEventSettings(state, slug);
  }

  return (
    <div className="kalenda-stack">
      <header className="kalenda-stack-sm">
        <h2 className="kalenda-title">Notifications</h2>
        <p className="kalenda-muted">
          Confirmation, Reminder und Storno/Umbuchung — Templates und Zeiten. Versand ist Mock bis
          SMTP-Backend.
        </p>
      </header>

      <label className="kalenda-row" style={{ gap: "0.75rem", alignItems: "flex-start" }}>
        <input
          type="checkbox"
          checked={state.globalEnabled}
          onChange={(e) => setState(setGlobalEnabled(e.target.checked))}
        />
        <span className="kalenda-stack-sm">
          <span className="kalenda-body">All Notifications</span>
          <span className="kalenda-muted">
            Master-Switch — aus = keine Mails, egal was pro Event aktiv ist.
          </span>
        </span>
      </label>

      {!state.globalEnabled ? (
        <p className="kalenda-conflict-banner" role="status">
          Globale Notifications sind aus. Reminder und Confirmation bleiben stumm.
        </p>
      ) : null}

      {events === null ? (
        <p className="kalenda-muted">Lade Event-Typen …</p>
      ) : null}

      {loadError ? (
        <p className="kalenda-error" role="alert">
          {loadError}
        </p>
      ) : null}

      {events !== null && rows.length === 0 ? (
        <div className="kalenda-panel-muted kalenda-stack" role="status">
          <h3 className="kalenda-title">Keine Event-Typen</h3>
          <p className="kalenda-muted">
            Lege zuerst buchbare Angebote an — danach erscheinen hier Notification-Settings.
          </p>
          <Link to="/app/event-types" className="kalenda-btn kalenda-btn-primary">
            Event-Typen öffnen
          </Link>
        </div>
      ) : null}

      {rows.length > 0 ? (
        <ul className="kalenda-stack" style={{ listStyle: "none", padding: 0, margin: 0 }}>
          {rows.map((ev) => {
            const s = settingsFor(ev.slug);
            const active = isEventNotificationsActive(state, ev.slug);
            const open = openSlug === ev.slug;
            return (
              <li key={ev.slug} className="kalenda-panel kalenda-stack">
                <div
                  className="kalenda-row"
                  style={{ justifyContent: "space-between", flexWrap: "wrap", gap: "0.5rem" }}
                >
                  <div className="kalenda-stack-sm">
                    <h3 className="kalenda-title">{ev.title}</h3>
                    <p className="kalenda-muted">
                      <code className="kalenda-token">{ev.slug}</code>
                    </p>
                  </div>
                  <span
                    className={
                      active
                        ? "kalenda-status kalenda-status-ok"
                        : "kalenda-status kalenda-status-warn"
                    }
                  >
                    {active ? "Aktiv" : "Inaktiv"}
                  </span>
                </div>

                <label className="kalenda-row" style={{ gap: "0.75rem" }}>
                  <input
                    type="checkbox"
                    checked={s.enabled}
                    disabled={!state.globalEnabled}
                    onChange={(e) => setState(setEventEnabled(ev.slug, e.target.checked))}
                  />
                  <span className="kalenda-body">Enabled für diesen Event-Typ</span>
                </label>

                <p className="kalenda-muted">
                  Confirmation {s.confirmationEnabled ? "an" : "aus"} ·{" "}
                  {s.reminders.filter((r) => r.enabled).length} Reminder · Cancellation{" "}
                  {s.cancellationEnabled ? "an" : "aus"} · Reschedule{" "}
                  {s.rescheduleEnabled ? "an" : "aus"}
                </p>

                <button
                  type="button"
                  className="kalenda-btn kalenda-btn-secondary"
                  aria-expanded={open}
                  onClick={() => {
                    setOpenSlug(open ? null : ev.slug);
                    setTemplateKind("confirmation");
                  }}
                >
                  {open ? "Einstellungen schließen" : "Einstellungen & Templates"}
                </button>

                {open ? (
                  <EventEditor
                    slug={ev.slug}
                    title={ev.title}
                    settings={s}
                    customMinutes={customMinutes}
                    setCustomMinutes={setCustomMinutes}
                    templateKind={templateKind}
                    setTemplateKind={setTemplateKind}
                    onPatch={(patch) => patchEvent(ev.slug, patch)}
                  />
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}


function EventEditor({
  slug,
  title,
  settings,
  customMinutes,
  setCustomMinutes,
  templateKind,
  setTemplateKind,
  onPatch,
}: {
  slug: string;
  title: string;
  settings: EventNotificationSettings;
  customMinutes: string;
  setCustomMinutes: (v: string) => void;
  templateKind: NotificationKind;
  setTemplateKind: (k: NotificationKind) => void;
  onPatch: (patch: Partial<EventNotificationSettings>) => void;
}) {
  const sampleVars = useMemo(

    () => ({ event_name: title, host_name: "kalenda" }),
    [title],
  );

  function updateReminders(reminders: ReminderConfig[]) {
    onPatch({ reminders });
  }

  function addPreset(minutes: number) {
    if (settings.reminders.some((r) => r.minutesBefore === minutes)) return;
    updateReminders([
      ...settings.reminders,
      {
        id: `rem_${minutes}_${crypto.randomUUID().slice(0, 6)}`,
        minutesBefore: minutes,
        enabled: true,
      },
    ]);
  }

  function addCustom() {
    const n = Number.parseInt(customMinutes, 10);
    if (!Number.isFinite(n) || n < 1) return;
    addPreset(n);
  }

  return (
    <div className="kalenda-stack kalenda-notif-editor">
      <section className="kalenda-stack-sm">
        <h4 className="kalenda-label">Kanäle</h4>
        <label className="kalenda-row" style={{ gap: "0.75rem" }}>
          <input
            type="checkbox"
            checked={settings.confirmationEnabled}
            onChange={(e) => onPatch({ confirmationEnabled: e.target.checked })}
          />
          <span className="kalenda-body">Confirmation</span>
        </label>
        <label className="kalenda-row" style={{ gap: "0.75rem" }}>
          <input
            type="checkbox"
            checked={settings.cancellationEnabled}
            onChange={(e) => onPatch({ cancellationEnabled: e.target.checked })}
          />
          <span className="kalenda-body">Cancellation</span>
        </label>
        <label className="kalenda-row" style={{ gap: "0.75rem" }}>
          <input
            type="checkbox"
            checked={settings.rescheduleEnabled}
            onChange={(e) => onPatch({ rescheduleEnabled: e.target.checked })}
          />
          <span className="kalenda-body">Reschedule</span>
        </label>
      </section>

      <section className="kalenda-stack">
        <h4 className="kalenda-label">Reminder</h4>
        <p className="kalenda-body">
          Reminder werden automatisch an den Buchenden gesendet (Mock bis Backend). Defaults: 24h +
          1h.
        </p>
        <ul className="kalenda-stack-sm" style={{ listStyle: "none", padding: 0, margin: 0 }}>
          {settings.reminders.map((r) => (
            <li key={r.id} className="kalenda-row" style={{ flexWrap: "wrap", gap: "0.5rem" }}>
              <label className="kalenda-row" style={{ gap: "0.5rem", flex: 1 }}>
                <input
                  type="checkbox"
                  checked={r.enabled}
                  onChange={(e) => {
                    updateReminders(
                      settings.reminders.map((x) =>
                        x.id === r.id ? { ...x, enabled: e.target.checked } : x,
                      ),
                    );
                  }}
                />
                <span className="kalenda-body">{formatReminderLabel(r.minutesBefore)}</span>
              </label>
              <button
                type="button"
                className="kalenda-btn kalenda-btn-secondary"
                onClick={() =>
                  updateReminders(settings.reminders.filter((x) => x.id !== r.id))
                }
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
        <div className="kalenda-row" style={{ flexWrap: "wrap", gap: "0.5rem" }}>
          {REMINDER_PRESETS.map((p) => (
            <button
              key={p.minutes}
              type="button"
              className="kalenda-btn kalenda-btn-secondary"
              disabled={settings.reminders.some((r) => r.minutesBefore === p.minutes)}
              onClick={() => addPreset(p.minutes)}
            >
              + {p.label}
            </button>
          ))}
        </div>
        <div className="kalenda-row" style={{ flexWrap: "wrap", gap: "0.5rem", alignItems: "end" }}>
          <div className="kalenda-stack-sm">
            <label className="kalenda-label" htmlFor={`custom-min-${slug}`}>
              Custom (Minuten vorher)
            </label>
            <input
              id={`custom-min-${slug}`}
              className="kalenda-input"
              type="number"
              min={1}
              value={customMinutes}
              onChange={(e) => setCustomMinutes(e.target.value)}
              style={{ maxWidth: "8rem" }}
            />
          </div>
          <button type="button" className="kalenda-btn kalenda-btn-secondary" onClick={addCustom}>
            + Custom Reminder
          </button>
        </div>
      </section>

      <section className="kalenda-stack">
        <h4 className="kalenda-label">Templates</h4>
        <nav className="kalenda-row" style={{ flexWrap: "wrap", gap: "0.35rem" }} aria-label="Template-Art">
          {KINDS.map((k) => (
            <button
              key={k}
              type="button"
              className={
                templateKind === k
                  ? "kalenda-btn kalenda-btn-primary"
                  : "kalenda-btn kalenda-btn-secondary"
              }
              onClick={() => setTemplateKind(k)}
            >
              {NOTIFICATION_KIND_LABELS[k]}
            </button>
          ))}
        </nav>
        <TemplateEditor
          kind={templateKind}
          value={settings.templates[templateKind]}
          sampleVars={sampleVars}
          onChange={(tpl) =>
            onPatch({
              templates: { ...settings.templates, [templateKind]: tpl },
            })
          }
          onReset={() => {
            const defaults = defaultTemplates();
            onPatch({
              templates: { ...settings.templates, [templateKind]: defaults[templateKind] },
            });
          }}
        />
      </section>
    </div>
  );
}
