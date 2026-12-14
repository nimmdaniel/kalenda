import { Label } from "@/components/ui/label";

import { formatTimezoneLabel, timezoneChoices } from "./timezones";

type Props = {
  value: string;
  detected: string;
  onChange: (tz: string) => void;
  id?: string;
  /** Quieter chrome for the date-step (Epic 11.5). */
  compact?: boolean;
};

export function TimezoneSelect({
  value,
  detected,
  onChange,
  id = "guest-tz",
  compact = false,
}: Props) {
  const zones = timezoneChoices(detected);
  return (
    <div className={compact ? "kalenda-field kalenda-tz kalenda-tz-compact" : "kalenda-field kalenda-tz"}>
      <Label htmlFor={id}>Zeitzone</Label>
      <select
        id={id}
        className="kalenda-select"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-describedby={compact ? undefined : `${id}-hint`}
      >
        {zones.map((z) => (
          <option key={z} value={z}>
            {formatTimezoneLabel(z)}
            {z === detected ? " · erkannt" : ""}
          </option>
        ))}
      </select>
      {!compact ? (
        <p id={`${id}-hint`} className="kalenda-muted">
          Erkannt: {formatTimezoneLabel(detected)}. Zeiten werden in dieser Zone angezeigt.
        </p>
      ) : (
        <p className="kalenda-tz-compact-hint">
          {formatTimezoneLabel(value)}
          {value === detected ? " · erkannt" : ""}
        </p>
      )}
    </div>
  );
}
