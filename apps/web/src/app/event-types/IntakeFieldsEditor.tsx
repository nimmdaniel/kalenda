import { slugify } from "../../admin/slug";
import type { IntakeField } from "../../admin/types";

export function emptyIntakeField(): IntakeField {
  return { key: "", label: "", type: "text", required: false, options: [] };
}

export function normalizeIntakeFields(fields: IntakeField[]): IntakeField[] {
  return fields.map((f) => ({
    ...f,
    label: f.label.trim(),
    key: f.key.trim(),
    options: f.options.map((o) => o.trim()).filter(Boolean),
  }));
}

export function validateIntakeFields(fields: IntakeField[]): string | null {
  for (const f of fields) {
    if (!f.label.trim()) return "Jedes Intake-Feld braucht ein Label.";
    if (!f.key.trim()) return "Jedes Intake-Feld braucht einen Key.";
    if (f.type === "select" && f.options.filter((o) => o.trim()).length === 0) {
      return `Select „${f.label}“ braucht mindestens eine Option.`;
    }
  }
  return null;
}

type Props = {
  fields: IntakeField[];
  onChange: (fields: IntakeField[]) => void;
  idPrefix: string;
};

export function IntakeFieldsEditor({ fields, onChange, idPrefix }: Props) {
  function setIntake(index: number, patch: Partial<IntakeField>) {
    onChange(
      fields.map((f, i) => {
        if (i !== index) return f;
        const next = { ...f, ...patch };
        if (patch.label !== undefined && !f.key) {
          next.key = slugify(patch.label);
        }
        if (patch.label !== undefined && f.key === slugify(f.label)) {
          next.key = slugify(patch.label);
        }
        return next;
      }),
    );
  }

  function moveIntake(index: number, dir: -1 | 1) {
    const j = index + dir;
    if (j < 0 || j >= fields.length) return;
    const next = [...fields];
    const tmp = next[index]!;
    next[index] = next[j]!;
    next[j] = tmp;
    onChange(next);
  }

  return (
    <div className="kalenda-stack-sm">
      <div className="kalenda-row" style={{ justifyContent: "space-between" }}>
        <p className="kalenda-label">Intake-Felder</p>
        <button
          type="button"
          className="kalenda-btn kalenda-btn-secondary"
          style={{ minHeight: "var(--hit-min)" }}
          onClick={() => onChange([...fields, emptyIntakeField()])}
        >
          Feld hinzufügen
        </button>
      </div>
      {fields.length === 0 ? (
        <p className="kalenda-muted">Keine Extra-Fragen — nur Name/E-Mail im Gast-Flow.</p>
      ) : (
        fields.map((f, index) => (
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
                  style={{ minHeight: "var(--hit-min)" }}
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
                    setIntake(index, { type: e.target.value as IntakeField["type"] })
                  }
                  style={{ minHeight: "var(--hit-min)" }}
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
                disabled={index === fields.length - 1}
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
                  onChange(fields.filter((_, i) => i !== index));
                }}
              >
                Entfernen
              </button>
            </div>
          </div>
        ))
      )}
    </div>
  );
}