import { bookingPath } from "./defaults";
import { centsToEurosInput, eurosToCents } from "./eventTypeValidate";
import { slugify } from "./slug";
import type { AdminEventTypeInput, AdminTrainer, IntakeField, WeeklyWindow } from "./types";

const DAY_LABELS = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"] as const;

type Props = {
  form: AdminEventTypeInput;
  setForm: (next: AdminEventTypeInput) => void;
  slugLocked: boolean;
  slugTouched: boolean;
  setSlugTouched: (v: boolean) => void;
  trainers: AdminTrainer[];
  idPrefix: string;
};

function emptyIntake(): IntakeField {
  return { key: "", label: "", type: "text", required: false, options: [] };
}

export function EventTypeFormFields({
  form,
  setForm,
  slugLocked,
  slugTouched,
  setSlugTouched,
  trainers,
  idPrefix,
}: Props) {
  const activeTrainers = trainers.filter((t) => t.active);

  function onTitleChange(title: string) {
    setForm({
      ...form,
      title,
      slug: slugLocked || slugTouched ? form.slug : slugify(title),
    });
  }

  function toggleDay(day: number) {
    const has = form.weekly_windows.some((w) => w.day === day);
    if (has) {
      setForm({
        ...form,
        weekly_windows: form.weekly_windows.filter((w) => w.day !== day),
      });
      return;
    }
    setForm({
      ...form,
      weekly_windows: [
        ...form.weekly_windows,
        { day, start: "09:00", end: "17:00" },
      ].sort((a, b) => a.day - b.day || a.start.localeCompare(b.start)),
    });
  }

  function updateWindow(day: number, patch: Partial<WeeklyWindow>) {
    setForm({
      ...form,
      weekly_windows: form.weekly_windows.map((w) =>
        w.day === day ? { ...w, ...patch } : w,
      ),
    });
  }

  function setIntake(index: number, patch: Partial<IntakeField>) {
    const intake_fields = form.intake_fields.map((f, i) => {
      if (i !== index) return f;
      const next = { ...f, ...patch };
      if (patch.label !== undefined && !f.key) {
        next.key = slugify(patch.label);
      }
      if (patch.label !== undefined && f.key === slugify(f.label)) {
        next.key = slugify(patch.label);
      }
      return next;
    });
    setForm({ ...form, intake_fields });
  }

  function moveIntake(index: number, dir: -1 | 1) {
    const j = index + dir;
    if (j < 0 || j >= form.intake_fields.length) return;
    const intake_fields = [...form.intake_fields];
    const tmp = intake_fields[index]!;
    intake_fields[index] = intake_fields[j]!;
    intake_fields[j] = tmp;
    setForm({ ...form, intake_fields });
  }

  function toggleTrainer(id: string) {
    const set = new Set(form.assigned_trainer_ids);
    if (set.has(id)) set.delete(id);
    else set.add(id);
    setForm({ ...form, assigned_trainer_ids: [...set] });
  }

  const selectedDays = new Set(form.weekly_windows.map((w) => w.day));

  return (
    <>
      <div className="kalenda-field">
        <label className="kalenda-label" htmlFor={`${idPrefix}-title`}>
          Titel
        </label>
        <input
          id={`${idPrefix}-title`}
          className="kalenda-input"
          required
          value={form.title}
          onChange={(e) => onTitleChange(e.target.value)}
          placeholder="Erstgespräch"
        />
      </div>

      <div className="kalenda-field">
        <label className="kalenda-label" htmlFor={`${idPrefix}-slug`}>
          Slug (URL)
        </label>
        <input
          id={`${idPrefix}-slug`}
          className="kalenda-input"
          required
          disabled={slugLocked}
          value={form.slug}
          onChange={(e) => {
            setSlugTouched(true);
            setForm({ ...form, slug: slugify(e.target.value) || e.target.value });
          }}
          placeholder="erstgespraech"
        />
        <p className="kalenda-muted">
          {slugLocked
            ? `Pfad ${bookingPath(form.slug)} (Slug nach Anlegen unveränderlich — Backend-Annahme).`
            : `Wird zu ${bookingPath(form.slug || "…")}`}
        </p>
      </div>

      <div className="kalenda-field">
        <label className="kalenda-label" htmlFor={`${idPrefix}-duration`}>
          Dauer (Minuten)
        </label>
        <input
          id={`${idPrefix}-duration`}
          className="kalenda-input"
          type="number"
          min={5}
          step={5}
          required
          value={form.duration_minutes}
          onChange={(e) =>
            setForm({ ...form, duration_minutes: Number(e.target.value) || 30 })
          }
        />
      </div>

      <div className="kalenda-row" style={{ alignItems: "stretch" }}>
        <div className="kalenda-field" style={{ flex: 1, minWidth: "8rem" }}>
          <label className="kalenda-label" htmlFor={`${idPrefix}-buffer`}>
            Puffer (Min.)
          </label>
          <input
            id={`${idPrefix}-buffer`}
            className="kalenda-input"
            type="number"
            min={0}
            step={5}
            value={form.buffer_minutes}
            onChange={(e) =>
              setForm({ ...form, buffer_minutes: Number(e.target.value) || 0 })
            }
          />
        </div>
        <div className="kalenda-field" style={{ flex: 1, minWidth: "8rem" }}>
          <label className="kalenda-label" htmlFor={`${idPrefix}-lead`}>
            Vorlauf (Std.)
          </label>
          <input
            id={`${idPrefix}-lead`}
            className="kalenda-input"
            type="number"
            min={0}
            value={form.min_lead_hours}
            onChange={(e) =>
              setForm({ ...form, min_lead_hours: Number(e.target.value) || 0 })
            }
          />
        </div>
        <div className="kalenda-field" style={{ flex: 1, minWidth: "8rem" }}>
          <label className="kalenda-label" htmlFor={`${idPrefix}-maxday`}>
            Max./Tag
          </label>
          <input
            id={`${idPrefix}-maxday`}
            className="kalenda-input"
            type="number"
            min={1}
            placeholder="∞"
            value={form.max_bookings_per_day ?? ""}
            onChange={(e) => {
              const raw = e.target.value.trim();
              setForm({
                ...form,
                max_bookings_per_day: raw === "" ? null : Math.max(1, Number(raw) || 1),
              });
            }}
          />
        </div>
      </div>

      <div className="kalenda-field">
        <label className="kalenda-label" htmlFor={`${idPrefix}-desc`}>
          Beschreibung (optional)
        </label>
        <textarea
          id={`${idPrefix}-desc`}
          className="kalenda-textarea"
          value={form.description}
          onChange={(e) => setForm({ ...form, description: e.target.value })}
        />
      </div>

      <div className="kalenda-stack-sm">
        <p className="kalenda-label">Verfügbarkeit (0 = Montag)</p>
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
        {form.weekly_windows.length === 0 ? (
          <p className="kalenda-muted">Keine Tage gewählt — Speichern blockiert.</p>
        ) : (
          form.weekly_windows.map((w) => (
            <div key={w.day} className="kalenda-row" style={{ alignItems: "flex-end" }}>
              <span className="kalenda-meta" style={{ minWidth: "2rem" }}>
                {DAY_LABELS[w.day]}
              </span>
              <div className="kalenda-field">
                <label className="kalenda-label" htmlFor={`${idPrefix}-start-${w.day}`}>
                  Von
                </label>
                <input
                  id={`${idPrefix}-start-${w.day}`}
                  className="kalenda-input"
                  type="time"
                  value={w.start}
                  onChange={(e) => updateWindow(w.day, { start: e.target.value })}
                />
              </div>
              <div className="kalenda-field">
                <label className="kalenda-label" htmlFor={`${idPrefix}-end-${w.day}`}>
                  Bis
                </label>
                <input
                  id={`${idPrefix}-end-${w.day}`}
                  className="kalenda-input"
                  type="time"
                  value={w.end}
                  onChange={(e) => updateWindow(w.day, { end: e.target.value })}
                />
              </div>
            </div>
          ))
        )}
      </div>

      <div className="kalenda-stack-sm">
        <div className="kalenda-row" style={{ justifyContent: "space-between" }}>
          <p className="kalenda-label">Intake-Felder</p>
          <button
            type="button"
            className="kalenda-btn kalenda-btn-secondary"
            onClick={() =>
              setForm({ ...form, intake_fields: [...form.intake_fields, emptyIntake()] })
            }
          >
            Feld hinzufügen
          </button>
        </div>
        {form.intake_fields.length === 0 ? (
          <p className="kalenda-muted">Keine Extra-Fragen — nur Name/E-Mail im Gast-Flow.</p>
        ) : (
          form.intake_fields.map((f, index) => (
            <div key={index} className="kalenda-panel-muted kalenda-stack-sm">
              <div className="kalenda-row" style={{ alignItems: "flex-end" }}>
                <div className="kalenda-field" style={{ flex: 2, minWidth: "8rem" }}>
                  <label className="kalenda-label" htmlFor={`${idPrefix}-in-label-${index}`}>
                    Label
                  </label>
                  <input
                    id={`${idPrefix}-in-label-${index}`}
                    className="kalenda-input"
                    value={f.label}
                    onChange={(e) => setIntake(index, { label: e.target.value })}
                    placeholder="Ziel"
                  />
                </div>
                <div className="kalenda-field" style={{ flex: 1, minWidth: "6rem" }}>
                  <label className="kalenda-label" htmlFor={`${idPrefix}-in-type-${index}`}>
                    Typ
                  </label>
                  <select
                    id={`${idPrefix}-in-type-${index}`}
                    className="kalenda-select"
                    value={f.type}
                    onChange={(e) =>
                      setIntake(index, {
                        type: e.target.value as IntakeField["type"],
                      })
                    }
                  >
                    <option value="text">text</option>
                    <option value="textarea">textarea</option>
                    <option value="select">select</option>
                  </select>
                </div>
              </div>
              <p className="kalenda-token">key: {f.key || "—"}</p>
              <label className="kalenda-row">
                <input
                  type="checkbox"
                  checked={f.required}
                  onChange={(e) => setIntake(index, { required: e.target.checked })}
                />
                <span className="kalenda-label">Pflichtfeld</span>
              </label>
              {f.type === "select" ? (
                <div className="kalenda-field">
                  <label className="kalenda-label" htmlFor={`${idPrefix}-in-opts-${index}`}>
                    Optionen (eine pro Zeile)
                  </label>
                  <textarea
                    id={`${idPrefix}-in-opts-${index}`}
                    className="kalenda-textarea"
                    value={f.options.join("\n")}
                    onChange={(e) =>
                      setIntake(index, {
                        options: e.target.value.split("\n").map((s) => s.trimEnd()),
                      })
                    }
                  />
                </div>
              ) : null}
              <div className="kalenda-row">
                <button
                  type="button"
                  className="kalenda-btn kalenda-btn-secondary"
                  disabled={index === 0}
                  onClick={() => moveIntake(index, -1)}
                >
                  Hoch
                </button>
                <button
                  type="button"
                  className="kalenda-btn kalenda-btn-secondary"
                  disabled={index === form.intake_fields.length - 1}
                  onClick={() => moveIntake(index, 1)}
                >
                  Runter
                </button>
                <button
                  type="button"
                  className="kalenda-btn kalenda-btn-danger"
                  onClick={() => {
                    const ok =
                      !f.key ||
                      window.confirm(
                        `Feld „${f.label || f.key}“ entfernen? Bestehende Antworten behalten den Key.`,
                      );
                    if (!ok) return;
                    setForm({
                      ...form,
                      intake_fields: form.intake_fields.filter((_, i) => i !== index),
                    });
                  }}
                >
                  Entfernen
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      <div className="kalenda-row" style={{ alignItems: "stretch" }}>
        <div className="kalenda-field" style={{ flex: 1, minWidth: "8rem" }}>
          <label className="kalenda-label" htmlFor={`${idPrefix}-price`}>
            Preis (€, leer = gratis)
          </label>
          <input
            id={`${idPrefix}-price`}
            className="kalenda-input"
            inputMode="decimal"
            placeholder="0,00"
            value={centsToEurosInput(form.price_cents)}
            onChange={(e) =>
              setForm({ ...form, price_cents: eurosToCents(e.target.value) })
            }
          />
        </div>
        <div className="kalenda-field" style={{ flex: 2, minWidth: "10rem" }}>
          <label className="kalenda-label" htmlFor={`${idPrefix}-video`}>
            Video-Link (optional)
          </label>
          <input
            id={`${idPrefix}-video`}
            className="kalenda-input"
            type="url"
            placeholder="https://…"
            value={form.video_link}
            onChange={(e) => setForm({ ...form, video_link: e.target.value })}
          />
        </div>
      </div>

      <div className="kalenda-stack-sm">
        <p className="kalenda-label">Trainer (Round-Robin)</p>
        <p className="kalenda-muted">
          Leer = alle aktiven Trainer. Auswahl schränkt den Pool für diesen Event-Typ ein.
        </p>
        {activeTrainers.length === 0 ? (
          <p className="kalenda-muted">Keine aktiven Trainer — zuerst im Trainer-Tab anlegen.</p>
        ) : (
          <div className="kalenda-stack-sm">
            {activeTrainers.map((t) => {
              const checked = form.assigned_trainer_ids.includes(t.id);
              return (
                <label key={t.id} className="kalenda-row">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleTrainer(t.id)}
                  />
                  <span className="kalenda-body">
                    {t.name}{" "}
                    <span className="kalenda-muted">({t.email})</span>
                  </span>
                </label>
              );
            })}
          </div>
        )}
      </div>
    </>
  );
}
