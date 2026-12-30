import { ChevronLeft, ChevronRight } from "lucide-react";
import { DayPicker, getDefaultClassNames, type DayPickerProps } from "react-day-picker";

import { cn } from "@/lib/utils";

export type CalendarProps = DayPickerProps;

/**
 * shadcn/ui-style Calendar (react-day-picker v9). Visual weight lives in
 * `kit.css` under `.kalenda-rdp` so tokens match Quiet Desk.
 */
export function Calendar({ className, classNames, showOutsideDays = false, ...props }: CalendarProps) {
  const defaults = getDefaultClassNames();

  return (
    <DayPicker
      showOutsideDays={showOutsideDays}
      className={cn("kalenda-rdp", className)}
      classNames={{
        ...defaults,
        root: cn("kalenda-rdp-root", defaults.root, classNames?.root),
        months: cn("kalenda-rdp-months", defaults.months, classNames?.months),
        month: cn("kalenda-rdp-month", defaults.month, classNames?.month),
        nav: cn("kalenda-rdp-nav", defaults.nav, classNames?.nav),
        button_previous: cn(
          "kalenda-rdp-nav-btn kalenda-btn kalenda-btn-secondary",
          defaults.button_previous,
          classNames?.button_previous,
        ),
        button_next: cn(
          "kalenda-rdp-nav-btn kalenda-btn kalenda-btn-secondary",
          defaults.button_next,
          classNames?.button_next,
        ),
        month_caption: cn("kalenda-rdp-caption", defaults.month_caption, classNames?.month_caption),
        caption_label: cn(
          "kalenda-headline kalenda-rdp-caption-label",
          defaults.caption_label,
          classNames?.caption_label,
        ),
        weekdays: cn("kalenda-rdp-weekdays", defaults.weekdays, classNames?.weekdays),
        weekday: cn("kalenda-rdp-weekday", defaults.weekday, classNames?.weekday),
        week: cn("kalenda-rdp-week", defaults.week, classNames?.week),
        day: cn("kalenda-rdp-day", defaults.day, classNames?.day),
        day_button: cn("kalenda-rdp-day-btn", defaults.day_button, classNames?.day_button),
        today: cn("kalenda-rdp-today", defaults.today, classNames?.today),
        outside: cn("kalenda-rdp-outside", defaults.outside, classNames?.outside),
        disabled: cn("kalenda-rdp-disabled", defaults.disabled, classNames?.disabled),
        selected: cn("kalenda-rdp-selected", defaults.selected, classNames?.selected),
        ...classNames,
      }}
      components={{
        Chevron: ({ className: chevronClass, orientation, disabled, size = 20 }) => {
          const Icon = orientation === "left" ? ChevronLeft : ChevronRight;
          return (
            <Icon
              className={cn(
                "kalenda-rdp-chevron",
                disabled && "kalenda-rdp-chevron-disabled",
                chevronClass,
              )}
              size={size}
              aria-hidden
            />
          );
        },
      }}
      {...props}
    />
  );
}