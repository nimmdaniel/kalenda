import type {
  EventNotificationSettings,
  NotificationKind,
  NotificationTemplate,
  ReminderConfig,
  TemplateVars,
} from "./types";

function rid(suffix: string): string {
  return `rem_${suffix}`;
}

export function defaultReminders(): ReminderConfig[] {
  return [
    { id: rid("24h"), minutesBefore: 1440, enabled: true },
    { id: rid("1h"), minutesBefore: 60, enabled: true },
  ];
}

export function defaultTemplates(): Record<NotificationKind, NotificationTemplate> {
  return {
    confirmation: {
      subject: "Termin bestätigt: {{event_name}}",
      body: [
        "Hallo {{guest_name}},",
        "",
        "dein Termin **{{event_name}}** ist bestätigt.",
        "",
        "- Datum: {{date}}",
        "- Uhrzeit: {{time}}",
        "- Ort: {{location}}",
        "",
        "Meeting-Link: {{meeting_link}}",
        "",
        "Bis bald,",
        "{{host_name}}",
      ].join("\n"),
    },
    reminder: {
      subject: "Erinnerung: {{event_name}} am {{date}}",
      body: [
        "Hallo {{guest_name}},",
        "",
        "kurze Erinnerung an deinen Termin **{{event_name}}**:",
        "",
        "- Datum: {{date}}",
        "- Uhrzeit: {{time}}",
        "- Ort: {{location}}",
        "",
        "{{meeting_link}}",
        "",
        "{{host_name}}",
      ].join("\n"),
    },
    cancellation: {
      subject: "Termin storniert: {{event_name}}",
      body: [
        "Hallo {{guest_name}},",
        "",
        "dein Termin **{{event_name}}** am {{date}} um {{time}} wurde storniert.",
        "",
        "Du kannst jederzeit einen neuen Termin buchen.",
        "",
        "{{host_name}}",
      ].join("\n"),
    },
    reschedule: {
      subject: "Termin verschoben: {{event_name}}",
      body: [
        "Hallo {{guest_name}},",
        "",
        "dein Termin **{{event_name}}** wurde verschoben.",
        "",
        "Neuer Zeitpunkt:",
        "- Datum: {{date}}",
        "- Uhrzeit: {{time}}",
        "- Ort: {{location}}",
        "",
        "{{meeting_link}}",
        "",
        "{{host_name}}",
      ].join("\n"),
    },
  };
}

export function defaultEventSettings(eventSlug: string): EventNotificationSettings {
  return {
    eventSlug,
    enabled: true,
    confirmationEnabled: true,
    cancellationEnabled: true,
    rescheduleEnabled: true,
    reminders: defaultReminders(),
    templates: defaultTemplates(),
  };
}

export function sampleTemplateVars(overrides?: Partial<TemplateVars>): TemplateVars {
  return {
    guest_name: "Alex Gast",
    event_name: "Erstgespräch",
    date: "Di., 16. Dez. 2026",
    time: "10:00",
    location: "Online (Link nach Buchung)",
    meeting_link: "https://meet.example.com/demo",
    host_name: "kalenda",
    ...overrides,
  };
}
