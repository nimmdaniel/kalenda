import { useCallback, useMemo, useRef, type KeyboardEvent } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

import { formatDayChip } from "./format";
import { todayIsoDay } from "./calendar";

type Props = {
  timeZone: string;
  todayDay?: string;
  /** ISO days YYYY-MM-DD with at least one free slot. */
  availableDays: Set<string>;
  selectedDay: string | null;
  onSelectDay: (day: string) => void;
  daysCount?: number;
};

function addDays(isoDay: string, n: number, timeZone: string): string {
  const d = new Date(`${isoDay}T12:00:00`);
  d.setDate(d.getDate() + n);
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
}

function ariaDayLabel(isoDay: string, timeZone: string, available: boolean): string {
  const long = new Date(`${isoDay}T12:00:00`).toLocaleDateString("de-AT", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone,
  });
  return available ? `${long}, Termine frei` : `${long}, nicht buchbar`;
}

export function DayChipStrip({
  timeZone,
  todayDay,
  availableDays,
  selectedDay,
  onSelectDay,
  daysCount = 14,
}: Props) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const today = todayDay ?? todayIsoDay(timeZone);
  const tomorrow = useMemo(() => addDays(today, 1, timeZone), [today, timeZone]);

  const days = useMemo(() => {
    const list: string[] = [];
    for (let i = 0; i < daysCount; i++) list.push(addDays(today, i, timeZone));
    if (
      selectedDay &&
      !list.includes(selectedDay) &&
      availableDays.has(selectedDay)
    ) {
      return [...list, selectedDay].sort();
    }
    return list;
  }, [today, timeZone, daysCount, selectedDay, availableDays]);

  const scrollBy = useCallback((dx: number) => {
    scrollRef.current?.scrollBy({ left: dx, behavior: "smooth" });
  }, []);

  const chipRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const focusChipIndex = useCallback(
    (index: number) => {
      const day = days[index];
      if (!day || !availableDays.has(day)) return;
      chipRefs.current[index]?.focus();
    },
    [availableDays, days],
  );

  const onChipKeyDown = useCallback(
    (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
      if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
      event.preventDefault();
      const delta = event.key === "ArrowRight" ? 1 : -1;
      for (let i = index + delta; i >= 0 && i < days.length; i += delta) {
        if (availableDays.has(days[i]!)) {
          focusChipIndex(i);
          return;
        }
      }
    },
    [availableDays, days, focusChipIndex],
  );

  return (
    <div className="kalenda-day-strip-wrap">
      <button
        type="button"
        className="kalenda-day-strip-arrow kalenda-btn kalenda-btn-secondary"
        aria-label="Frühere Tage"
        onClick={() => scrollBy(-200)}
      >
        <ChevronLeft aria-hidden />
      </button>
      <div
        ref={scrollRef}
        className="kalenda-day-strip"
        role="listbox"
        aria-label="Verfügbare Tage"
      >
        {days.map((day, index) => {
          const available = availableDays.has(day);
          const selected = selectedDay === day;
          const chip = formatDayChip(day, timeZone);
          const label =
            day === today ? "Heute" : day === tomorrow ? "Morgen" : chip.weekday;
          return (
            <button
              key={day}
              ref={(el) => {
                chipRefs.current[index] = el;
              }}
              type="button"
              role="option"
              aria-selected={selected}
              aria-label={ariaDayLabel(day, timeZone, available)}
              disabled={!available}
              className={
                selected
                  ? "kalenda-day-chip kalenda-day-chip-selected"
                  : available
                    ? "kalenda-day-chip kalenda-day-chip-available"
                    : "kalenda-day-chip kalenda-day-chip-muted"
              }
              onKeyDown={(e) => onChipKeyDown(e, index)}
              onClick={() => available && onSelectDay(day)}
            >
              <span className="kalenda-day-chip-week">{label}</span>
              <span className="kalenda-day-chip-date">{chip.date}</span>
              {available && !selected ? (
                <span className="kalenda-day-chip-dot" aria-hidden />
              ) : null}
            </button>
          );
        })}
      </div>
      <button
        type="button"
        className="kalenda-day-strip-arrow kalenda-btn kalenda-btn-secondary"
        aria-label="Spätere Tage"
        onClick={() => scrollBy(200)}
      >
        <ChevronRight aria-hidden />
      </button>
    </div>
  );
}