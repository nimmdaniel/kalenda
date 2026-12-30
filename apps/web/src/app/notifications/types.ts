/** Notification settings (Epic 9) — UI + localStorage mock; no real SMTP. */

export type NotificationKind =
  | "confirmation"
  | "reminder"
  | "cancellation"
  | "reschedule";

export type ReminderConfig = {
  id: string;
  /** Minutes before the appointment start. */
  minutesBefore: number;
  enabled: boolean;
};

export type NotificationTemplate = {
  subject: string;
  body: string;
};

export type EventNotificationSettings = {
  eventSlug: string;
  /** Per-event master switch. */
  enabled: boolean;
  confirmationEnabled: boolean;
  cancellationEnabled: boolean;
  rescheduleEnabled: boolean;
  reminders: ReminderConfig[];
  templates: Record<NotificationKind, NotificationTemplate>;
};

export type NotificationsState = {
  /** Global master switch. */
  globalEnabled: boolean;
  byEvent: Record<string, EventNotificationSettings>;
};

export type TemplateVars = {
  guest_name: string;
  event_name: string;
  date: string;
  time: string;
  location: string;
  meeting_link: string;
  host_name: string;
};

export type BookingNotificationStatus = {
  kind: NotificationKind;
  label: string;
  state: "sent" | "scheduled" | "skipped";
  detail?: string;
};

export const NOTIFICATION_KIND_LABELS: Record<NotificationKind, string> = {
  confirmation: "Confirmation",
  reminder: "Reminder",
  cancellation: "Cancellation",
  reschedule: "Reschedule",
};

export const REMINDER_PRESETS: { minutes: number; label: string }[] = [
  { minutes: 1440, label: "24 Stunden vorher" },
  { minutes: 60, label: "1 Stunde vorher" },
  { minutes: 30, label: "30 Minuten vorher" },
];

export const TEMPLATE_VARIABLES: { key: keyof TemplateVars; hint: string }[] = [
  { key: "guest_name", hint: "Name des Gastes" },
  { key: "event_name", hint: "Event-Typ Titel" },
  { key: "date", hint: "Datum" },
  { key: "time", hint: "Uhrzeit" },
  { key: "location", hint: "Ort / Video" },
  { key: "meeting_link", hint: "Meeting-URL" },
  { key: "host_name", hint: "Host / Marke" },
];
