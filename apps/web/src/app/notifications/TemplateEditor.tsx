import { useMemo, useState } from "react";

import { sampleTemplateVars } from "./defaults";
import { sendTestEmailMock } from "./store";
import { previewToHtml, renderTemplate } from "./templates";
import {
  NOTIFICATION_KIND_LABELS,
  TEMPLATE_VARIABLES,
  type NotificationKind,
  type NotificationTemplate,
  type TemplateVars,
} from "./types";

type Props = {
  kind: NotificationKind;
  value: NotificationTemplate;
  sampleVars?: Partial<TemplateVars>;
  onChange: (next: NotificationTemplate) => void;
  onReset: () => void;
};

export function TemplateEditor({ kind, value, sampleVars, onChange, onReset }: Props) {
  const [toast, setToast] = useState<string | null>(null);
  const [testing, setTesting] = useState(false);

  const vars = useMemo(() => sampleTemplateVars(sampleVars), [sampleVars]);
  const subjectPreview = renderTemplate(value.subject, vars);
  const bodyHtml = previewToHtml(renderTemplate(value.body, vars));

  function insertVar(key: string) {
    const token = `{{${key}}}`;
    onChange({ ...value, body: `${value.body}${value.body.endsWith("\n") ? "" : "\n"}${token}` });
  }

  async function sendTest() {
    setTesting(true);
    setToast(null);
    const res = await sendTestEmailMock(kind);
    setTesting(false);
    setToast(
      `Test gesendet (Mock) · ${NOTIFICATION_KIND_LABELS[kind]} → ${res.to}`,
    );
    window.setTimeout(() => setToast(null), 4000);
  }

  return (
    <div className="kalenda-stack">
      <p className="kalenda-muted">
        Aktuell Mock — echte Mails kommen mit Backend-Integration. Variablen:{" "}
        {TEMPLATE_VARIABLES.map((v) => `{{${v.key}}}`).join(", ")}.
      </p>

      <div className="kalenda-notif-vars kalenda-row" style={{ flexWrap: "wrap", gap: "0.35rem" }}>
        {TEMPLATE_VARIABLES.map((v) => (
          <button
            key={v.key}
            type="button"
            className="kalenda-btn kalenda-btn-secondary"
            title={v.hint}
            onClick={() => insertVar(v.key)}
          >
            {`{{${v.key}}}`}
          </button>
        ))}
      </div>

      <label className="kalenda-label" htmlFor={`tpl-subj-${kind}`}>
        Betreff
      </label>
      <input
        id={`tpl-subj-${kind}`}
        className="kalenda-input"
        value={value.subject}
        onChange={(e) => onChange({ ...value, subject: e.target.value })}
      />

      <label className="kalenda-label" htmlFor={`tpl-body-${kind}`}>
        Text (Markdown-ähnlich: **fett**, Zeilenumbrüche)
      </label>
      <textarea
        id={`tpl-body-${kind}`}
        className="kalenda-input kalenda-notif-textarea"
        rows={10}
        value={value.body}
        onChange={(e) => onChange({ ...value, body: e.target.value })}
      />

      <div className="kalenda-row" style={{ flexWrap: "wrap", gap: "0.5rem" }}>
        <button type="button" className="kalenda-btn kalenda-btn-secondary" onClick={onReset}>
          Reset to Default
        </button>
        <button
          type="button"
          className="kalenda-btn kalenda-btn-primary"
          disabled={testing}
          onClick={() => void sendTest()}
        >
          {testing ? "Sende …" : "Send Test Email"}
        </button>
      </div>

      {toast ? (
        <p className="kalenda-status kalenda-status-ok" role="status">
          {toast}
        </p>
      ) : null}

      <div className="kalenda-panel-muted kalenda-stack-sm">
        <h4 className="kalenda-label">Live-Preview</h4>
        <p className="kalenda-title">{subjectPreview}</p>
        <div
          className="kalenda-notif-preview kalenda-body"
          dangerouslySetInnerHTML={{ __html: bodyHtml }}
        />
      </div>
    </div>
  );
}
