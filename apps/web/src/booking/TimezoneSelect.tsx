import { formatTimezoneLabel, timezoneChoices } from "./timezones";

type Props = {
  value: string;
  detected: string;
  onChange: (tz: string) => void;
  id?: string;
};

export function TimezoneSelect({ value, detected, onChange, id = "guest-tz" }: Props) {
  const zones = timezoneChoices(detected);
  return (
    <div className="kalenda-field kalenda-tz">
      <label className="kalenda-label" htmlFor={id}>
        Zeitzone
      </label>
      <select
        id={id}
        className="kalenda-select"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-describedby={`${id}-hint`}
      >
        {zones.map((z) => (
          <option key={z} value={z}>
            {formatTimezoneLabel(z)}
            {z === detected ? " · erkannt" : ""}
          </option>
        ))}
      </select>
      <p id={`${id}-hint`} className="kalenda-muted">
        Erkannt: {formatTimezoneLabel(detected)}. Zeiten werden in dieser Zone angezeigt.
      </p>
    </div>
  );
}
