import { useMemo } from "react";
import { deAT } from "react-day-picker/locale";

import { Calendar } from "@/components/ui/calendar";

import {
  addMonths,
  buildMonthGrid,
  isoDayToUtcDate,
  monthStart,
  parseIsoDay,
  utcDateToIsoDay,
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

  const month = useMemo(() => isoDayToUtcDate(viewDay), [viewDay]);
  const selected = useMemo(
    () => (selectedDay ? isoDayToUtcDate(selectedDay) : undefined),
    [selectedDay],
  );
  const today = useMemo(() => isoDayToUtcDate(todayDay), [todayDay]);

  const disabled = useMemo(
    () => (date: Date) => !availableDays.has(utcDateToIsoDay(date)),
    [availableDays],
  );

  const modifiers = useMemo(
    () => ({
      available: (date: Date) => availableDays.has(utcDateToIsoDay(date)),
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
        startMonth={startMonth}
        endMonth={endMonth}
        onMonthChange={(next) => {
          const y = next.getUTCFullYear();
          const m = next.getUTCMonth();
          onViewChange(monthStart(y, m));
        }}
        selected={selected}
        onSelect={(day) => {
          if (!day) return;
          const iso = utcDateToIsoDay(day);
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