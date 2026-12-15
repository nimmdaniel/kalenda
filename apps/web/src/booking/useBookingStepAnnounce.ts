import { useEffect, useRef, useState } from "react";

import { formatDayChip } from "./format";

type Step = "pick" | "form" | "done";

type Options = {
  step: Step;
  selectedDay: string | null;
  showConfirmation: boolean;
  tz: string;
};

/** Screen reader announcements and focus moves on booking step changes. */
export function useBookingStepAnnounce({ step, selectedDay, showConfirmation, tz }: Options) {
  const [liveMessage, setLiveMessage] = useState("");
  const pickDateTitleRef = useRef<HTMLHeadingElement>(null);
  const pickTimeTitleRef = useRef<HTMLHeadingElement>(null);
  const prevRef = useRef<{
    step: Step;
    selectedDay: string | null;
    showConfirmation: boolean;
  } | null>(null);

  useEffect(() => {
    const prev = prevRef.current;
    prevRef.current = { step, selectedDay, showConfirmation };

    let message = "";
    let focusEl: HTMLElement | null = null;

    if (showConfirmation) {
      message = "Schritt 4: Termin bestätigt.";
      focusEl = document.getElementById("kalenda-confirm-title");
    } else if (step === "form") {
      message = "Schritt 3: Deine Angaben.";
      focusEl = document.getElementById("kalenda-booking-form-heading");
    } else if (step === "pick" && selectedDay) {
      const chip = formatDayChip(selectedDay, tz);
      if (prev && prev.selectedDay !== selectedDay) {
        message = `${chip.weekday}, ${chip.date} ausgewählt. Uhrzeit wählen.`;
      } else if (prev && prev.step === "form") {
        message = "Zurück zur Uhrzeitwahl.";
      } else if (!prev || prev.step !== "pick" || !prev.selectedDay) {
        message = "Schritt 2: Uhrzeit wählen.";
      }
      focusEl = pickTimeTitleRef.current;
    } else if (step === "pick") {
      if (prev?.selectedDay && !selectedDay) {
        message = "Schritt 1: Datum wählen.";
      } else if (!prev) {
        message = "Schritt 1: Datum wählen.";
      }
      focusEl = pickDateTitleRef.current;
    }

    if (!message) return;
    setLiveMessage(message);
    const t = window.setTimeout(() => focusEl?.focus(), 0);
    return () => window.clearTimeout(t);
  }, [step, selectedDay, showConfirmation, tz]);

  return { liveMessage, pickDateTitleRef, pickTimeTitleRef };
}