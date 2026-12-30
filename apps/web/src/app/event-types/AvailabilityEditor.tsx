import { useMemo, useState } from "react";

import { updateAdminEventType } from "../../admin/api";
import { DEFAULT_WEEKLY_WINDOWS } from "../../admin/defaults";
import { windowIsValid } from "../../admin/eventTypeValidate";
import type { AdminEventType, WeeklyWindow } from "../../admin/types";
import { guestTimeZone } from "../../booking/format";
import {
  getAvailabilityExtras,
  setAvailabilityExtras,
  timezoneChoices,
  validateOverrides,
  type DateOverride,
  type OverrideWindow,
} from "./availabilityMeta";

const DAY_LABELS = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"] as const;

type Props = {
  eventType: AdminEventType;
  apiToken: string;
  onClose: () => void;
  onSaved: () => void;
};

export function AvailabilityEditor({ eventType, apiToken, onClose, onSaved }: Props) {
  const browserTz = useMemo(() => guestTimeZone(), []);
  const extras0 = getAvailabilityExtras(eventType.slug);

  const [windows, setWindows] = useState<WeeklyWindow[]>(() =>
    eventType.weekly_windows.length
      ? eventType.weekly_windows.map((w) => ({ ...w }))
      : DEFAULT_WEEKLY_WINDOWS.map((w) => ({ ...w })),
  );
  const [bufferMinutes, setBufferMinutes] = useState(eventType.buffer_minutes);
  const [minLeadHours, setMinLeadHours] = useState(eventType.min_lead_hours);
  const [maxPerDay, setMaxPerDay] = useState<number | null>(eventType.max_bookings_per_day);
  const [timezone, setTimezone] = useState(extras0.timezone);
  const [overrides, setOverrides] = useState<DateOverride[]>(
    () => extras0.overrides.map((o) => ({ ...o, windows: o.windows.map((w) => ({ ...w })) })),
  );
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const selectedDays = useMemo(() => new Set(windows.map((w) => w.day)), [windows]);

  function toggleDay(day: number) {
    const has = windows.some((w) => w.day === day);
    if (has) {
      setWindows(windows.filter((w) => w.day !== day));
      return;
    }
    setWindows(
      [...windows, { day, start: "09:00", end: "17:00" }].sort(
        (a, b) => a.day - b.day || a.start.localeCompare(b.start),
      ),
    );
  }

  function updateWindow(index: number, patch: Partial<WeeklyWindow>) {
    setWindows(windows.map((w, i) => (i === index ? { ...w, ...patch } : w)));
  }

  function addWindowForDay(day: number) {
    setWindows(
      [...windows, { day, start: "13:00", end: "17:00" }].sort(
        (a, b) => a.day - b.day || a.start.localeCompare(b.start),
      ),
    );
  }

  function removeWindow(index: number) {
    setWindows(windows.filter((_, i) => i !== index));
  }

  function addOverride() {
    const today = new Date().toISOString().slice(0, 10);
    setOverrides([
      ...overrides,
      { date: today, kind: "closed", windows: [] },
    ]);
  }

  function updateOverride(index: number, patch: Partial<DateOverride>) {
    setOverrides(overrides.map((o, i) => (i === index ? { ...o, ...patch } : o)));
  }

  function updateOverrideWindow(oi: number, wi: number, patch: Partial<OverrideWindow>) {
    setOverrides(
      overrides.map((o, i) => {
        if (i !== oi) return o;
        return {
          ...o,
          windows: o.windows.map((w, j) => (j === wi ? { ...w, ...patch } : w)),
        };
      }),
    );
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (windows.length === 0) {
      setError("Mindestens ein wöchentliches Fenster setzen.");
      return;
    }
    for (const w of windows) {
      if (!windowIsValid(w)) {
        setError(`Fenster ungültig: Tag ${w.day} ${w.start}–${w.end}.`);
        return;
      }
    }
    if (bufferMinutes < 0 || minLeadHours < 0) {
      setError("Puffer und Vorlauf dürfen nicht negativ sein.");
      return;
    }
    if (maxPerDay !== null && maxPerDay < 1) {
      setError("Max./Tag mindestens 1 oder leer.");
      return;
    }
    const ovErr = validateOverrides(overrides);
    if (ovErr) {
      setError(ovErr);
      return;
    }

    setSaving(true);
    try {
      const { id: _id, ...rest } = eventType;
      await updateAdminEventType(apiToken, eventType.slug, {
        ...rest,
        weekly_windows: windows,
        buffer_minutes: bufferMinutes,
        min_lead_hours: minLeadHours,
        max_bookings_per_day: maxPerDay,
      });
      setAvailabilityExtras(eventType.slug, { timezone, overrides });
      onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  }

  const zones = timezoneChoices(browserTz);

  return (
    <form className="kalenda-stack" onSubmit={save}>
      <header className="kalenda-row" style={{ justifyContent: "space-between" }}>
        <div className="kalenda-stack-sm">
          <h1 className="kalenda-headline">Verfügbarkeit</h1>
          <p className="kalenda-muted">
            {eventType.title}{" "}
            <span className="kalenda-token">({eventType.slug})</span>
          </p>
        </div>
        <button type="button" className="kalenda-btn kalenda-btn-secondary" onClick={onClose}>
          Zurück
        </button>
      </header>

      {error ? (
        <p className="kalenda-error" role="alert">
          {error}
        </p>
      ) : null}

      <div className="kalenda-panel kalenda-stack">
        <h2 className="kalenda-title">Zeitzone</h2>
        <p className="kalenda-muted">
          Browser: {browserTz}. Gespeicherte Zone steuert die Anzeige; Slot-Berechnung folgt
          weiterhin der Kalender-Timezone der API, bis Backend ein Feld hat.
        </p>
        <div className="kalenda-field">
          <label className="kalenda-label" htmlFor="av-tz">
            Timezone (IANA)
          </label>
          <select
            id="av-tz"
            className="kalenda-select"
            value={timezone}
            onChange={(e) => setTimezone(e.target.value)}
          >
            {zones.map((z) => (
              <option key={z} value={z}>
                {z}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="kalenda-panel kalenda-stack">
        <h2 className="kalenda-title">Wöchentliche Zeiten</h2>
        <div className="kalenda-row" role="group" aria-label="Wochentage">
          {DAY_LABELS.map((label, day) => (
            <button
              key={label}
              type="button"
              className="kalenda-slot"
              aria-pressed={selectedDays.has(day)}
              onClick={() => toggleDay(day)}
            >
              {label}
            </button>
          ))}
        </div>
        {windows.length === 0 ? (
          <p className="kalenda-muted">Keine Tage — Speichern blockiert.</p>
        ) : (
          <div className="kalenda-stack-sm">
            {windows.map((w, index) => (
              <div key={`${w.day}-${index}-${w.start}`} className="kalenda-row" style={{ alignItems: "flex-end" }}>
                <span className="kalenda-meta" style={{ minWidth: "2rem" }}>
                  {DAY_LABELS[w.day]}
                </span>
                <div className="kalenda-field">
                  <label className="kalenda-label" htmlFor={`av-start-${index}`}>
                    Von
                  </label>
                  <input
                    id={`av-start-${index}`}
                    className="kalenda-input"
                    type="time"
                    value={w.start}
                    onChange={(e) => updateWindow(index, { start: e.target.value })}
                  />
                </div>
                <div className="kalenda-field">
                  <label className="kalenda-label" htmlFor={`av-end-${index}`}>
                    Bis
                  </label>
                  <input
                    id={`av-end-${index}`}
                    className="kalenda-input"
                    type="time"
                    value={w.end}
                    onChange={(e) => updateWindow(index, { end: e.target.value })}
                  />
                </div>
                <button
                  type="button"
                  className="kalenda-btn kalenda-btn-secondary"
                  onClick={() => addWindowForDay(w.day)}
                >
                  + Fenster
                </button>
                <button
                  type="button"
                  className="kalenda-btn kalenda-btn-danger"
                  onClick={() => removeWindow(index)}
                >
                  Entfernen
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="kalenda-panel kalenda-stack">
        <h2 className="kalenda-title">Buffer, Notice, Limits</h2>
        <div className="kalenda-row" style={{ alignItems: "stretch" }}>
          <div className="kalenda-field" style={{ flex: 1, minWidth: "8rem" }}>
            <label className="kalenda-label" htmlFor="av-buffer">
              Puffer (Min.)
            </label>
            <input
              id="av-buffer"
              className="kalenda-input"
              type="number"
              min={0}
              step={5}
              value={bufferMinutes}
              onChange={(e) => setBufferMinutes(Number(e.target.value) || 0)}
            />
          </div>
          <div className="kalenda-field" style={{ flex: 1, minWidth: "8rem" }}>
            <label className="kalenda-label" htmlFor="av-lead">
              Minimum Notice (Std.)
            </label>
            <input
              id="av-lead"
              className="kalenda-input"
              type="number"
              min={0}
              value={minLeadHours}
              onChange={(e) => setMinLeadHours(Number(e.target.value) || 0)}
            />
          </div>
          <div className="kalenda-field" style={{ flex: 1, minWidth: "8rem" }}>
            <label className="kalenda-label" htmlFor="av-max">
              Max. Buchungen / Tag
            </label>
            <input
              id="av-max"
              className="kalenda-input"
              type="number"
              min={1}
              placeholder="∞"
              value={maxPerDay ?? ""}
              onChange={(e) => {
                const raw = e.target.value.trim();
                setMaxPerDay(raw === "" ? null : Math.max(1, Number(raw) || 1));
              }}
            />
          </div>
        </div>
      </div>

      <div className="kalenda-panel kalenda-stack">
        <div className="kalenda-row" style={{ justifyContent: "space-between" }}>
          <h2 className="kalenda-title">Date Overrides</h2>
          <button type="button" className="kalenda-btn kalenda-btn-secondary" onClick={addOverride}>
            Ausnahme hinzufügen
          </button>
        </div>
        <p className="kalenda-muted">
          Geschlossen oder eigene Fenster an einem Datum. Lokal bis Override-API existiert.
        </p>
        {overrides.length === 0 ? (
          <p className="kalenda-body">Keine Ausnahmen — die Woche gilt unverändert.</p>
        ) : (
          overrides.map((o, index) => (
            <div key={`${o.date}-${index}`} className="kalenda-panel-muted kalenda-stack-sm">
              <div className="kalenda-row" style={{ alignItems: "flex-end" }}>
                <div className="kalenda-field">
                  <label className="kalenda-label" htmlFor={`ov-date-${index}`}>
                    Datum
                  </label>
                  <input
                    id={`ov-date-${index}`}
                    className="kalenda-input"
                    type="date"
                    value={o.date}
                    onChange={(e) => updateOverride(index, { date: e.target.value })}
                  />
                </div>
                <div className="kalenda-field">
                  <label className="kalenda-label" htmlFor={`ov-kind-${index}`}>
                    Art
                  </label>
                  <select
                    id={`ov-kind-${index}`}
                    className="kalenda-select"
                    value={o.kind}
                    onChange={(e) => {
                      const kind = e.target.value as DateOverride["kind"];
                      updateOverride(index, {
                        kind,
                        windows:
                          kind === "custom" && o.windows.length === 0
                            ? [{ start: "09:00", end: "12:00" }]
                            : o.windows,
                      });
                    }}
                  >
                    <option value="closed">Geschlossen</option>
                    <option value="custom">Eigene Fenster</option>
                  </select>
                </div>
                <button
                  type="button"
                  className="kalenda-btn kalenda-btn-danger"
                  onClick={() => setOverrides(overrides.filter((_, i) => i !== index))}
                >
                  Entfernen
                </button>
              </div>
              {o.kind === "custom"
                ? o.windows.map((w, wi) => (
                    <div key={wi} className="kalenda-row" style={{ alignItems: "flex-end" }}>
                      <div className="kalenda-field">
                        <label className="kalenda-label" htmlFor={`ov-s-${index}-${wi}`}>
                          Von
                        </label>
                        <input
                          id={`ov-s-${index}-${wi}`}
                          className="kalenda-input"
                          type="time"
                          value={w.start}
                          onChange={(e) =>
                            updateOverrideWindow(index, wi, { start: e.target.value })
                          }
                        />
                      </div>
                      <div className="kalenda-field">
                        <label className="kalenda-label" htmlFor={`ov-e-${index}-${wi}`}>
                          Bis
                        </label>
                        <input
                          id={`ov-e-${index}-${wi}`}
                          className="kalenda-input"
                          type="time"
                          value={w.end}
                          onChange={(e) =>
                            updateOverrideWindow(index, wi, { end: e.target.value })
                          }
                        />
                      </div>
                      <button
                        type="button"
                        className="kalenda-btn kalenda-btn-secondary"
                        onClick={() =>
                          updateOverride(index, {
                            windows: [...o.windows, { start: "14:00", end: "18:00" }],
                          })
                        }
                      >
                        + Fenster
                      </button>
                      {o.windows.length > 1 ? (
                        <button
                          type="button"
                          className="kalenda-btn kalenda-btn-danger"
                          onClick={() =>
                            updateOverride(index, {
                              windows: o.windows.filter((_, j) => j !== wi),
                            })
                          }
                        >
                          Entfernen
                        </button>
                      ) : null}
                    </div>
                  ))
                : null}
            </div>
          ))
        )}
      </div>

      <div className="kalenda-row">
        <button type="submit" className="kalenda-btn kalenda-btn-primary" disabled={saving}>
          {saving ? "Speichert …" : "Verfügbarkeit speichern"}
        </button>
        <button type="button" className="kalenda-btn kalenda-btn-secondary" onClick={onClose}>
          Abbrechen
        </button>
      </div>
    </form>
  );
}
