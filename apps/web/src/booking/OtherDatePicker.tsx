import { useEffect, useMemo, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Sheet, SheetContent } from "@/components/ui/sheet";

import { monthStart, parseIsoDay, todayIsoDay } from "./calendar";
import { MonthCalendar } from "./MonthCalendar";

type Props = {
  timeZone: string;
  todayDay: string;
  availableDays: Set<string>;
  selectedDay: string | null;
  onSelectDay: (day: string) => void;
};

export function OtherDatePicker({
  timeZone,
  todayDay,
  availableDays,
  selectedDay,
  onSelectDay,
}: Props) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [mobile, setMobile] = useState(false);
  const [viewDay, setViewDay] = useState(() => {
    const anchor = selectedDay ?? todayDay;
    const { year, monthIndex } = parseIsoDay(anchor);
    return monthStart(year, monthIndex);
  });

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 47.99rem)");
    const sync = () => setMobile(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    if (!open) return;
    const anchor = selectedDay ?? todayDay;
    const { year, monthIndex } = parseIsoDay(anchor);
    setViewDay(monthStart(year, monthIndex));
  }, [open, selectedDay, todayDay]);

  const calendar = useMemo(
    () => (
      <MonthCalendar
        viewDay={viewDay}
        selectedDay={selectedDay}
        todayDay={todayDay}
        availableDays={availableDays}
        onSelectDay={(day) => {
          onSelectDay(day);
          setOpen(false);
        }}
        onViewChange={setViewDay}
      />
    ),
    [viewDay, selectedDay, todayDay, availableDays, onSelectDay],
  );

  const body = (
    <>
      <DialogTitle id="kalenda-other-date-title">Anderes Datum</DialogTitle>
      {calendar}
      <Button type="button" className="kalenda-other-date-close" onClick={() => setOpen(false)}>
        Schließen
      </Button>
    </>
  );

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className="kalenda-other-date-link"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls="kalenda-other-date-title"
        onClick={() => setOpen(true)}
      >
        Anderes Datum wählen
      </button>
      {mobile ? (
        <Sheet
          open={open}
          onOpenChange={(next) => {
            setOpen(next);
            if (!next) triggerRef.current?.focus();
          }}
        >
          <SheetContent aria-labelledby="kalenda-other-date-title">{body}</SheetContent>
        </Sheet>
      ) : (
        <Dialog
          open={open}
          onOpenChange={(next) => {
            setOpen(next);
            if (!next) triggerRef.current?.focus();
          }}
        >
          <DialogContent aria-labelledby="kalenda-other-date-title" className="kalenda-other-date-popover">
            {body}
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}