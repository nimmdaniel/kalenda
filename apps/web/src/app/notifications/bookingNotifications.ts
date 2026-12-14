/**
 * Stub: which notifications are sent/scheduled for a booking (Epic 9.5).
 */

import { formatReminderLabel } from "./templates";
import { ensureEventSettings, isEventNotificationsActive, loadNotifications } from "./store";
import {
  NOTIFICATION_KIND_LABELS,
  type BookingNotificationStatus,
  type NotificationsState,
} from "./types";

export function notificationStatusesForBooking(
  eventSlug: string,
  opts: {
    bookingStartIso: string;
    status?: string;
    now?: Date;
    state?: NotificationsState;
  },
): BookingNotificationStatus[] {
  const state = opts.state ?? loadNotifications();
  const settings = ensureEventSettings(state, eventSlug);
  const active = isEventNotificationsActive(state, eventSlug);
  const now = opts.now ?? new Date();
  const start = new Date(opts.bookingStartIso);
  const cancelled = opts.status === "cancelled" || opts.status === "canceled";

  const out: BookingNotificationStatus[] = [];

  if (!active) {
    return [
      {
        kind: "confirmation",
        label: NOTIFICATION_KIND_LABELS.confirmation,
        state: "skipped",
        detail: "Notifications deaktiviert",
      },
    ];
  }

  if (settings.confirmationEnabled) {
    out.push({
      kind: "confirmation",
      label: NOTIFICATION_KIND_LABELS.confirmation,
      state: "sent",
      detail: "Mock — bei Buchung",
    });
  } else {
    out.push({
      kind: "confirmation",
      label: NOTIFICATION_KIND_LABELS.confirmation,
      state: "skipped",
      detail: "Ausgeschaltet",
    });
  }

  for (const rem of settings.reminders) {
    if (!rem.enabled) {
      out.push({
        kind: "reminder",
        label: `Reminder · ${formatReminderLabel(rem.minutesBefore)}`,
        state: "skipped",
        detail: "Ausgeschaltet",
      });
      continue;
    }
    const fireAt = new Date(start.getTime() - rem.minutesBefore * 60_000);
    if (cancelled) {
      out.push({
        kind: "reminder",
        label: `Reminder · ${formatReminderLabel(rem.minutesBefore)}`,
        state: "skipped",
        detail: "Buchung storniert",
      });
    } else if (fireAt.getTime() <= now.getTime()) {
      out.push({
        kind: "reminder",
        label: `Reminder · ${formatReminderLabel(rem.minutesBefore)}`,
        state: "sent",
        detail: "Mock — Zeitpunkt erreicht",
      });
    } else {
      out.push({
        kind: "reminder",
        label: `Reminder · ${formatReminderLabel(rem.minutesBefore)}`,
        state: "scheduled",
        detail: formatReminderLabel(rem.minutesBefore),
      });
    }
  }

  if (cancelled && settings.cancellationEnabled) {
    out.push({
      kind: "cancellation",
      label: NOTIFICATION_KIND_LABELS.cancellation,
      state: "sent",
      detail: "Mock — Storno",
    });
  }

  return out;
}

/** Guest confirmation screen: show “email sent” when confirmation is effectively on. */
export function shouldShowConfirmationSent(eventSlug: string): boolean {
  const state = loadNotifications();
  if (!isEventNotificationsActive(state, eventSlug)) return false;
  return ensureEventSettings(state, eventSlug).confirmationEnabled;
}
