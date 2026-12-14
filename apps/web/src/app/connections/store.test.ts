import { beforeEach, describe, expect, test } from "bun:test";

import {
  connectCalendarMock,
  conflictCheckingConnections,
  disconnectConnection,
  loadConnections,
  saveConnections,
  updateConnection,
  validateAddInput,
} from "./store";

beforeEach(() => {
  const store = new Map<string, string>();
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
      removeItem: (k: string) => {
        store.delete(k);
      },
      clear: () => store.clear(),
    },
  });
});


describe("validateAddInput", () => {
  test("oauth providers need no credentials", () => {
    expect(validateAddInput({ provider: "google" })).toBeNull();
    expect(validateAddInput({ provider: "outlook" })).toBeNull();
  });

  test("caldav requires url user password", () => {
    expect(validateAddInput({ provider: "caldav" })).toMatch(/URL/);
    expect(
      validateAddInput({
        provider: "nextcloud",
        serverUrl: "https://nc.example",
        username: "u",
      }),
    ).toMatch(/App-Passwort/);
  });
});

describe("connectCalendarMock", () => {
  test("google placeholder adds connection", async () => {
    const result = await connectCalendarMock({ provider: "google" });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.connection.provider).toBe("google");
    expect(loadConnections()).toHaveLength(1);
  });

  test("nextcloud normalizes dav url and selects calendars", async () => {
    const result = await connectCalendarMock({
      provider: "nextcloud",
      serverUrl: "https://cloud.example.com",
      username: "ada",
      password: "app-secret",
      selectedCalendars: ["personal", "work"],
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.connection.serverUrl).toBe(
      "https://cloud.example.com/remote.php/dav",
    );
    expect(result.connection.selectedCalendars).toEqual(["personal", "work"]);
    expect(result.connection.useForConflictCheck).toBe(true);
  });

  test("password fail returns error", async () => {
    const result = await connectCalendarMock({
      provider: "caldav",
      serverUrl: "https://dav.example.com",
      username: "u",
      password: "fail",
    });
    expect(result.ok).toBe(false);
    expect(loadConnections()).toHaveLength(0);
  });
});

describe("disconnect + conflict toggle", () => {
  test("disconnect removes row; toggle filters conflict checkers", async () => {
    const a = await connectCalendarMock({ provider: "google" });
    expect(a.ok).toBe(true);
    if (!a.ok) return;
    expect(conflictCheckingConnections()).toHaveLength(1);
    updateConnection(a.connection.id, { useForConflictCheck: false });
    expect(conflictCheckingConnections()).toHaveLength(0);
    disconnectConnection(a.connection.id);
    expect(loadConnections()).toHaveLength(0);
  });

  test("saveConnections roundtrip", () => {
    saveConnections([]);
    expect(loadConnections()).toEqual([]);
  });
});
