import type { ScopeMode } from "./ownership";
import type { UserRole } from "./types";

type Props = {
  role: UserRole;
  mode: ScopeMode;
  onChange: (mode: ScopeMode) => void;
};

/** Admin-only: Mine vs All. Hosts always see mine (control hidden). */
export function ScopeFilter({ role, mode, onChange }: Props) {
  if (role !== "admin") return null;
  return (
    <div className="kalenda-row" role="group" aria-label="Sichtbarkeit">
      <button
        type="button"
        className={
          mode === "mine" ? "kalenda-btn kalenda-filter-on" : "kalenda-btn kalenda-btn-secondary"
        }
        aria-pressed={mode === "mine"}
        onClick={() => onChange("mine")}
      >
        Nur meine
      </button>
      <button
        type="button"
        className={
          mode === "all" ? "kalenda-btn kalenda-filter-on" : "kalenda-btn kalenda-btn-secondary"
        }
        aria-pressed={mode === "all"}
        onClick={() => onChange("all")}
      >
        Alle
      </button>
    </div>
  );
}
