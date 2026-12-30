/** Calendar connection types (Epic 8) — UI + localStorage mock; no real OAuth/CalDAV yet. */

export type CalendarProvider = "google" | "outlook" | "nextcloud" | "caldav";

export type ConnectionStatus = "connected" | "error" | "syncing";

export type AccountCalendar = {
  id: string;
  name: string;
};

export type CalendarConnection = {
  id: string;
  name: string;
  provider: CalendarProvider;
  status: ConnectionStatus;
  /** ISO timestamp of last successful sync mock; null while syncing/never. */
  lastSyncAt: string | null;
  lastError: string | null;
  /** When true, busy events from this calendar block public booking slots. */
  useForConflictCheck: boolean;
  /** Epic 10 — owning host; connections are per-user. */
  ownerUserId?: string;
  /** CalDAV / Nextcloud server base URL. */
  serverUrl?: string;
  username?: string;
  /** Calendars discovered under the account (mock). */
  availableCalendars: AccountCalendar[];
  /** Subset selected for sync / conflict checks. */
  selectedCalendars: string[];
};

export type AddCalendarInput = {
  provider: CalendarProvider;
  name?: string;
  serverUrl?: string;
  username?: string;
  /** App password — never persisted in mock store (only validated). */
  password?: string;
  selectedCalendars?: string[];
  ownerUserId?: string;
};


export const PROVIDER_LABELS: Record<CalendarProvider, string> = {
  google: "Google",
  outlook: "Outlook",
  nextcloud: "Nextcloud",
  caldav: "CalDAV",
};
