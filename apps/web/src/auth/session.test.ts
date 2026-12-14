import { beforeEach, describe, expect, test } from "bun:test";

import { AuthError, getSession, setSession, signIn, signOut, signUp } from "./session";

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
  setSession(null);
});

describe("mock auth", () => {
  test("signup then signin", async () => {
    const created = await signUp("Ada", "ada@example.com", "secret1");
    expect(created.user.email).toBe("ada@example.com");
    expect(created.user.role).toBe("admin");
    expect(getSession()?.user.name).toBe("Ada");
    signOut();
    expect(getSession()).toBeNull();
    const again = await signIn("ada@example.com", "secret1");
    expect(again.user.id).toBe(created.user.id);
  });

  test("second signup is host", async () => {
    await signUp("Ada", "ada@example.com", "secret1");
    signOut();
    const bob = await signUp("Bob", "bob@example.com", "secret1");
    expect(bob.user.role).toBe("host");
  });


  test("demo account works without signup", async () => {
    const s = await signIn("demo@kalenda.local", "demodem");
    expect(s.user.name).toBe("Demo User");
  });

  test("rejects short password", async () => {
    await expect(signIn("x@y.z", "123")).rejects.toBeInstanceOf(AuthError);
  });
});
