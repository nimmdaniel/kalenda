/**
 * Notifications store — localStorage mock.
 */

import { defaultEventSettings, defaultTemplates } from "./defaults";
import type {
  EventNotificationSettings,
  NotificationKind,
  NotificationTemplate,
  NotificationsState,
  ReminderConfig,
} from "./types";

const STORAGE_KEY = "kalenda_notifications";

export function emptyState(): NotificationsState {
  return { globalEnabled: true, byEvent: {} };
}

export function loadNotifications(): NotificationsState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return emptyState();
    return normalizeState(JSON.parse(raw) as Partial<NotificationsState>);
  } catch {
    return emptyState();
  }
}

export function saveNotifications(state: NotificationsState): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(normalizeState(state)));
}

export function normalizeState(partial: Partial<NotificationsState> | null | undefined): NotificationsState {
  const byEvent: Record<string, EventNotificationSettings> = {};
  const src = partial?.byEvent;
  if (src && typeof src === "object") {
    for (const [slug, row] of Object.entries(src)) {
      const n = normalizeEventSettings(slug, row);
      if (n) byEvent[slug] = n;
    }
  }
  return {
    globalEnabled: typeof partial?.globalEnabled === "boolean" ? partial.globalEnabled : true,
    byEvent,
  };
}

function normalizeTemplate(raw: unknown, fallback: NotificationTemplate): NotificationTemplate {
  if (!raw || typeof raw !== "object") return { ...fallback };
  const o = raw as Record<string, unknown>;
  return {
    subject: typeof o.subject === "string" ? o.subject : fallback.subject,
    body: typeof o.body === "string" ? o.body : fallback.body,
  };
}

export function normalizeEventSettings(
  slug: string,
  raw: unknown,
): EventNotificationSettings | null {
  if (!slug.trim()) return null;
  const base = defaultEventSettings(slug);
  if (!raw || typeof raw !== "object") return base;
  const o = raw as Record<string, unknown>;
  const templatesSrc =
    o.templates && typeof o.templates === "object"
      ? (o.templates as Record<string, unknown>)
      : {};
  const defaults = defaultTemplates();
  const kinds: NotificationKind[] = [
    "confirmation",
    "reminder",
    "cancellation",
    "reschedule",
  ];
  const templates = {} as Record<NotificationKind, NotificationTemplate>;
  for (const k of kinds) {
    templates[k] = normalizeTemplate(templatesSrc[k], defaults[k]);
  }

  let reminders: ReminderConfig[] = base.reminders;
  if (Array.isArray(o.reminders)) {
    reminders = o.reminders
      .map((r, i) => {
        if (!r || typeof r !== "object") return null;
        const row = r as Record<string, unknown>;
        const minutes =
          typeof row.minutesBefore === "number" && row.minutesBefore > 0
            ? Math.round(row.minutesBefore)
            : null;
        if (minutes == null) return null;
        return {
          id:
            typeof row.id === "string" && row.id.trim()
              ? row.id.trim()
              : `rem_${i}_${minutes}`,
          minutesBefore: minutes,
          enabled: typeof row.enabled === "boolean" ? row.enabled : true,
        } satisfies ReminderConfig;
      })
      .filter(Boolean) as ReminderConfig[];
    if (reminders.length === 0) reminders = base.reminders;
  }

  return {
    eventSlug: slug,
    enabled: typeof o.enabled === "boolean" ? o.enabled : base.enabled,
    confirmationEnabled:
      typeof o.confirmationEnabled === "boolean"
        ? o.confirmationEnabled
        : base.confirmationEnabled,
    cancellationEnabled:
      typeof o.cancellationEnabled === "boolean"
        ? o.cancellationEnabled
        : base.cancellationEnabled,
    rescheduleEnabled:
      typeof o.rescheduleEnabled === "boolean"
        ? o.rescheduleEnabled
        : base.rescheduleEnabled,
    reminders,
    templates,
  };
}

/** Ensure settings exist for a slug (lazy default). */
export function ensureEventSettings(
  state: NotificationsState,
  slug: string,
): EventNotificationSettings {
  const existing = state.byEvent[slug];
  if (existing) return existing;
  return defaultEventSettings(slug);
}

export function upsertEventSettings(
  slug: string,
  patch: Partial<EventNotificationSettings>,
): NotificationsState {
  const state = loadNotifications();
  const current = ensureEventSettings(state, slug);
  const next = normalizeEventSettings(slug, { ...current, ...patch, eventSlug: slug });
  if (!next) return state;
  state.byEvent[slug] = next;
  saveNotifications(state);
  return state;
}

export function setGlobalEnabled(enabled: boolean): NotificationsState {
  const state = loadNotifications();
  state.globalEnabled = enabled;
  saveNotifications(state);
  return state;
}

export function setEventEnabled(slug: string, enabled: boolean): NotificationsState {
  return upsertEventSettings(slug, { enabled });
}

/** Effective: global AND event enabled. */
export function isEventNotificationsActive(
  state: NotificationsState,
  slug: string,
): boolean {
  if (!state.globalEnabled) return false;
  return ensureEventSettings(state, slug).enabled;
}

export async function sendTestEmailMock(
  kind: NotificationKind,
  toEmail = "host@example.com",
): Promise<{ ok: true; to: string; kind: NotificationKind }> {
  await new Promise((r) => setTimeout(r, 350));
  return { ok: true, to: toEmail, kind };
}
