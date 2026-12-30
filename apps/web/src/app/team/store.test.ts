import { beforeEach, describe, expect, test } from "bun:test";

import {
  addInvitedMember,
  ensureMemberFromSession,
  loadMembers,
  removeMember,
  validateInvite,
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

describe("team store", () => {
  test("first session user becomes admin", () => {
    const list = ensureMemberFromSession({
      id: "u1",
      name: "Ada",
      email: "ada@example.com",
      role: "admin",
    });
    expect(list).toHaveLength(1);
    expect(list[0]!.role).toBe("admin");
  });

  test("invite validates and adds member", () => {
    expect(validateInvite({ name: "", email: "a@b.c", role: "host" })).toMatch(/Name/);
    const created: string[] = [];
    const result = addInvitedMember(
      { name: "Bob", email: "bob@example.com", role: "host" },
      (u) => {
        created.push(u.email);
      },
    );
    expect(result.ok).toBe(true);
    expect(created).toEqual(["bob@example.com"]);
    expect(loadMembers().some((m) => m.email === "bob@example.com" && m.status === "invited")).toBe(
      true,
    );
  });

  test("cannot remove self", () => {
    ensureMemberFromSession({
      id: "u1",
      name: "Ada",
      email: "ada@example.com",
      role: "admin",
    });
    expect(removeMember("u1", "u1").ok).toBe(false);
  });
});
