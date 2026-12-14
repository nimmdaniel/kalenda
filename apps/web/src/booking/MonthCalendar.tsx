import {
  addMonths,
  buildMonthGrid,
  formatMonthTitle,
  parseIsoDay,
  weekdayLabels,
} from "./calendar";

type Props = {
  /** Visible month anchor (any ISO day in that month). */
  viewDay: string;
  selectedDay: string | null;
  /** ISO day for “today” highlight (guest TZ). */
  todayDay: string;
  /** Days that have at least one free slot. */
  availableDays: Set<string>;
  onSelectDay: (day: string) => void;
  onViewChange: (isoDayInMonth: string) => void;
  /** Softer empty when month has no available days. */
  emptyLabel?: string;
};

export function MonthCalendar({
  viewDay,
  selectedDay,
  todayDay,
  availableDays,
  onSelectDay,
  onViewChange,
  emptyLabel = "In diesem Monat keine freien Tage.",
}: Props) {
  const { year, monthIndex } = parseIsoDay(viewDay);
  const cells = buildMonthGrid(year, monthIndex);
  const labels = weekdayLabels();
  const monthHasAvailability = cells.some(
    (c) => c.day && c.inMonth && availableDays.has(c.day),
  );

  function shift(delta: number) {
    const next = addMonths(viewDay, delta);
    const m = String(next.monthIndex + 1).padStart(2, "0");
    onViewChange(`${next.year}-${m}-01`);
  }

  return (
    <div className="kalenda-cal" role="group" aria-label="Kalender">
      <div className="kalenda-cal-nav">
        <button
          type="button"
          className="kalenda-btn kalenda-btn-secondary kalenda-cal-nav-btn"
          aria-label="Vorheriger Monat"
          onClick={() => shift(-1)}
        >
          ‹
        </button>
        <h2 className="kalenda-headline kalenda-cal-title">
          {formatMonthTitle(year, monthIndex)}
        </h2>
        <button
          type="button"
          className="kalenda-btn kalenda-btn-secondary kalenda-cal-nav-btn"
          aria-label="Nächster Monat"
          onClick={() => shift(1)}
        >
          ›
        </button>
      </div>

      <div className="kalenda-cal-weekdays" aria-hidden="true">
        {labels.map((w) => (
          <span key={w} className="kalenda-cal-weekday">
            {w}
          </span>
        ))}
      </div>

      <div className="kalenda-cal-grid" role="grid" aria-label={formatMonthTitle(year, monthIndex)}>
        {cells.map((cell, i) => {
          if (!cell.day || !cell.inMonth) {
            return <span key={`pad-${i}`} className="kalenda-cal-cell kalenda-cal-pad" />;
          }
          const available = availableDays.has(cell.day);
          const selected = selectedDay === cell.day;
          const isToday = todayDay === cell.day;
          const dayNum = Number(cell.day.slice(8));
          return (
            <button
              key={cell.day}
              type="button"
              role="gridcell"
              className="kalenda-cal-cell"
              data-available={available ? "true" : "false"}
              data-today={isToday ? "true" : undefined}
              disabled={!available}
              aria-pressed={selected}
              aria-current={isToday ? "date" : undefined}
              aria-label={`${cell.day}${available ? ", verfügbar" : ", keine Termine"}`}
              onClick={() => available && onSelectDay(cell.day!)}
            >
              <span className="kalenda-cal-daynum">{dayNum}</span>
            </button>
          );
        })}
      </div>

      {!monthHasAvailability ? (
        <p className="kalenda-cal-empty" role="status">
          {emptyLabel}
        </p>
      ) : !selectedDay ? (
        <p className="kalenda-cal-hint">Verfügbare Tage sind hervorgehoben — tippe einen an.</p>
      ) : null}
    </div>
  );
}
