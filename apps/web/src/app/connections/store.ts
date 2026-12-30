/**
 * Calendar connections store — localStorage mock + stub “API”.
 * Passwords are validated then discarded; never written to disk.
 */

import { isHttpUrl, mockDiscoverCalendars, nextcloudDavUrl } from "./caldav";
import {
  PROVIDER_LABELS,
  type AddCalendarInput,
  type CalendarConnection,
  type CalendarProvider,
  type ConnectionStatus,
} from "./types";

const STORAGE_KEY = "kalenda_calendar_connections";

export type ConnectResult =
  | { ok: true; connection: CalendarConnection }
  | { ok: false; error: string };

function newId(): string {
  return `cal_${crypto.randomUUID().slice(0, 10)}`;
}

export function loadConnections(): CalendarConnection[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.map((row) => normalizeConnection(row)).filter(Boolean) as CalendarConnection[];
  } catch {
    return [];
  }
}

export function saveConnections(list: CalendarConnection[]): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(list.map((c) => normalizeConnection(c))));
}

function isProvider(v: unknown): v is CalendarProvider {
  return v === "google" || v === "outlook" || v === "nextcloud" || v === "caldav";
}

function isStatus(v: unknown): v is ConnectionStatus {
  return v === "connected" || v === "error" || v === "syncing";
}

export function normalizeConnection(raw: unknown): CalendarConnection | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  if (typeof o.id !== "string" || !o.id.trim()) return null;
  if (!isProvider(o.provider)) return null;
  const available = Array.isArray(o.availableCalendars)
    ? o.availableCalendars
        .filter(
          (c): c is { id: string; name: string } =>
            !!c &&
            typeof c === "object" &&
            typeof (c as { id?: unknown }).id === "string" &&
            typeof (c as { name?: unknown }).name === "string",
        )
        .map((c) => ({ id: c.id, name: c.name }))
    : [];
  const selected = Array.isArray(o.selectedCalendars)
    ? o.selectedCalendars.filter((id): id is string => typeof id === "string")
    : available.slice(0, 1).map((c) => c.id);
  return {
    id: o.id.trim(),
    name:
      typeof o.name === "string" && o.name.trim()
        ? o.name.trim()
        : `${PROVIDER_LABELS[o.provider]} Kalender`,
    provider: o.provider,
    status: isStatus(o.status) ? o.status : "connected",
    lastSyncAt: typeof o.lastSyncAt === "string" ? o.lastSyncAt : null,
    lastError: typeof o.lastError === "string" ? o.lastError : null,
    useForConflictCheck:
      typeof o.useForConflictCheck === "boolean" ? o.useForConflictCheck : true,
    ownerUserId: typeof o.ownerUserId === "string" ? o.ownerUserId : undefined,
    serverUrl: typeof o.serverUrl === "string" ? o.serverUrl : undefined,
    username: typeof o.username === "string" ? o.username : undefined,
    availableCalendars: available,
    selectedCalendars: selected,
  };
}

/** Connections visible to the current user (Hosts: own only; Admin can pass all). */
export function connectionsForUser(
  userId: string,
  opts?: { role?: "admin" | "host"; mode?: "mine" | "all" },
): CalendarConnection[] {
  const all = loadConnections();
  const role = opts?.role ?? "host";
  const mode = opts?.mode ?? "mine";
  if (role === "admin" && mode === "all") return all;
  return all.filter((c) => !c.ownerUserId || c.ownerUserId === userId);
}


export function disconnectConnection(id: string): CalendarConnection[] {
  const next = loadConnections().filter((c) => c.id !== id);
  saveConnections(next);
  return next;
}

export function updateConnection(
  id: string,
  patch: Partial<
    Pick<
      CalendarConnection,
      | "useForConflictCheck"
      | "selectedCalendars"
      | "status"
      | "lastError"
      | "lastSyncAt"
      | "name"
    >
  >,
): CalendarConnection[] {
  const next = loadConnections().map((c) => {
    if (c.id !== id) return c;
    return normalizeConnection({ ...c, ...patch }) ?? c;
  });
  saveConnections(next);
  return next;
}

export function validateAddInput(input: AddCalendarInput): string | null {
  if (!isProvider(input.provider)) return "Unbekannter Kalender-Typ.";
  if (input.provider === "google" || input.provider === "outlook") {
    return null;
  }
  const url = (input.serverUrl ?? "").trim();
  if (!url) return "Server-URL ist erforderlich.";
  const resolved =
    input.provider === "nextcloud" ? nextcloudDavUrl(url) : url;
  if (!isHttpUrl(resolved)) {
    return "Server-URL muss mit http:// oder https:// beginnen.";
  }
  if (!(input.username ?? "").trim()) return "Benutzername ist erforderlich.";
  if (!(input.password ?? "").trim()) {
    return "App-Passwort ist erforderlich (nicht dein Hauptpasswort).";
  }
  return null;
}

/**
 * Mock connect — simulates OAuth/CalDAV handshake.
 * Intentional failure: password === "fail" for CalDAV demos.
 */
export async function connectCalendarMock(input: AddCalendarInput): Promise<ConnectResult> {
  const validation = validateAddInput(input);
  if (validation) return { ok: false, error: validation };

  await delay(450);

  if (
    (input.provider === "caldav" || input.provider === "nextcloud") &&
    (input.password ?? "").trim().toLowerCase() === "fail"
  ) {
    return {
      ok: false,
      error: "Anmeldung fehlgeschlagen — URL, Benutzername oder App-Passwort prüfen.",
    };
  }

  const provider = input.provider;
  let serverUrl: string | undefined;
  let available = [] as CalendarConnection["availableCalendars"];
  let selected = input.selectedCalendars ?? [];

  if (provider === "nextcloud" || provider === "caldav") {
    serverUrl =
      provider === "nextcloud"
        ? nextcloudDavUrl(input.serverUrl ?? "")
        : (input.serverUrl ?? "").trim().replace(/\/+$/, "");
    available = mockDiscoverCalendars(provider, input.username ?? "");
    if (selected.length === 0) {
      selected = available.slice(0, 1).map((c) => c.id);
    }
    selected = selected.filter((id) => available.some((c) => c.id === id));
    if (selected.length === 0 && available[0]) selected = [available[0].id];
  } else if (provider === "google") {
    available = [
      { id: "primary", name: "Primary" },
      { id: "work", name: "Work" },
    ];
    selected = ["primary"];
  } else {
    available = [
      { id: "calendar", name: "Calendar" },
      { id: "work", name: "Work" },
    ];
    selected = ["calendar"];
  }

  const name =
    input.name?.trim() ||
    (provider === "nextcloud" || provider === "caldav"
      ? `${PROVIDER_LABELS[provider]} · ${input.username?.trim()}`
      : `${PROVIDER_LABELS[provider]} Kalender`);

  const connection: CalendarConnection = {
    id: newId(),
    name,
    provider,
    status: "connected",
    lastSyncAt: new Date().toISOString(),
    lastError: null,
    useForConflictCheck: true,
    ownerUserId: input.ownerUserId,
    serverUrl,
    username: input.username?.trim() || undefined,
    availableCalendars: available,
    selectedCalendars: selected,
  };


  const list = [...loadConnections(), connection];
  saveConnections(list);
  return { ok: true, connection };
}

/** Connections that actively block booking slots. */
export function conflictCheckingConnections(
  list: CalendarConnection[] = loadConnections(),
): CalendarConnection[] {
  return list.filter(
    (c) => c.useForConflictCheck && c.status !== "error" && c.selectedCalendars.length > 0,
  );
}

function delay(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}
