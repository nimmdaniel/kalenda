import { useMemo } from "react";
import { deAT } from "react-day-picker/locale";

import { Calendar } from "@/components/ui/calendar";

import { addMonths, buildMonthGrid, monthStart, parseIsoDay } from "./calendar";

/**
 * react-day-picker arbeitet mit Daten um lokale Mitternacht. Die Tage der Buchungslogik sind
 * Kalendertage ohne Zeitzone (YYYY-MM-DD). Deshalb hier durchgehend lokale Felder verwenden:
 * mit UTC-Feldern verschiebt sich der Tag östlich von UTC um einen Tag nach hinten.
 */
function isoDayToLocalDate(isoDay: string): Date {
  const { year, monthIndex, day } = parseIsoDay(isoDay);
  return new Date(year, monthIndex, day);
}

function localDateToIsoDay(date: Date): string {
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${m}-${d}`;
}

/** Grenzen kommen als UTC-Mitternacht des Kalendertags; in lokale Mitternacht desselben Tags umrechnen. */
function utcBoundToLocalDate(date: Date | undefined): Date | undefined {
  return date ? new Date(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()) : undefined;
}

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
  /** First month the guest can open. */
  startMonth?: Date;
  /** Last month the guest can open. */
  endMonth?: Date;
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
  startMonth,
  endMonth,
  emptyLabel = "In diesem Monat keine freien Tage.",
}: Props) {
  const { year, monthIndex } = parseIsoDay(viewDay);
  const cells = buildMonthGrid(year, monthIndex);
  const monthHasAvailability = cells.some(
    (c) => c.day && c.inMonth && availableDays.has(c.day),
  );

  const month = useMemo(() => isoDayToLocalDate(viewDay), [viewDay]);
  const selected = useMemo(
    () => (selectedDay ? isoDayToLocalDate(selectedDay) : undefined),
    [selectedDay],
  );
  const today = useMemo(() => isoDayToLocalDate(todayDay), [todayDay]);
  const startBound = useMemo(() => utcBoundToLocalDate(startMonth), [startMonth]);
  const endBound = useMemo(() => utcBoundToLocalDate(endMonth), [endMonth]);

  const disabled = useMemo(
    () => (date: Date) => !availableDays.has(localDateToIsoDay(date)),
    [availableDays],
  );

  const modifiers = useMemo(
    () => ({
      available: (date: Date) => availableDays.has(localDateToIsoDay(date)),
    }),
    [availableDays],
  );

  return (
    <div className="kalenda-cal" role="group" aria-label="Kalender">
      <Calendar
        mode="single"
        locale={deAT}
        weekStartsOn={1}
        numerals="latn"
        month={month}
        startMonth={startBound}
        endMonth={endBound}
        onMonthChange={(next) => {
          const y = next.getFullYear();
          const m = next.getMonth();
          onViewChange(monthStart(y, m));
        }}
        selected={selected}
        onSelect={(day) => {
          if (!day) return;
          const iso = localDateToIsoDay(day);
          if (availableDays.has(iso)) onSelectDay(iso);
        }}
        today={today}
        disabled={disabled}
        modifiers={modifiers}
        modifiersClassNames={{ available: "kalenda-rdp-mod-available" }}
        showOutsideDays={false}
      />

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