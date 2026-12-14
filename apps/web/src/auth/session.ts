/**
 * Mock auth session for the Foundation epic (#115).
 *
 * Backend-Annahme: Keine echte Auth-API. Session lebt in localStorage.
 * Später durch JWT/Cookie + /api/auth ersetzen — gleiche Session-Shape behalten.
 */

export type AuthUser = {
  id: string;
  email: string;
  name: string;
};

export type AuthSession = {
  user: AuthUser;
  createdAt: string;
};

const STORAGE_KEY = "kalenda_auth_session";
const USERS_KEY = "kalenda_auth_users";

type StoredUser = AuthUser & { password: string };

function readUsers(): StoredUser[] {
  try {
    const raw = localStorage.getItem(USERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as StoredUser[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeUsers(users: StoredUser[]): void {
  localStorage.setItem(USERS_KEY, JSON.stringify(users));
}

export function getSession(): AuthSession | null {
  if (typeof localStorage === "undefined") return null;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AuthSession;
    if (!parsed?.user?.email) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function setSession(session: AuthSession | null): void {
  if (session) localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
  else localStorage.removeItem(STORAGE_KEY);
}

export class AuthError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AuthError";
  }
}

/** Simulated network delay for loading states. */
function delay(ms = 350): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

export async function signIn(email: string, password: string): Promise<AuthSession> {
  await delay();
  const e = email.trim().toLowerCase();
  if (!e || !password) throw new AuthError("E-Mail und Passwort sind erforderlich.");
  if (password.length < 6) throw new AuthError("Passwort mindestens 6 Zeichen.");

  const users = readUsers();
  const found = users.find((u) => u.email === e);
  if (!found) {
    // Demo: first login creates an ephemeral session without signup (empty DB).
    // Prefer signup for a stored account; still allow demo@kalenda.local / demodem
    if (e === "demo@kalenda.local" && password === "demodem") {
      const session: AuthSession = {
        user: { id: "demo", email: e, name: "Demo User" },
        createdAt: new Date().toISOString(),
      };
      setSession(session);
      return session;
    }
    throw new AuthError("Unbekannte E-Mail oder falsches Passwort.");
  }
  if (found.password !== password) {
    throw new AuthError("Unbekannte E-Mail oder falsches Passwort.");
  }
  const session: AuthSession = {
    user: { id: found.id, email: found.email, name: found.name },
    createdAt: new Date().toISOString(),
  };
  setSession(session);
  return session;
}

export async function signUp(
  name: string,
  email: string,
  password: string,
): Promise<AuthSession> {
  await delay();
  const e = email.trim().toLowerCase();
  const n = name.trim();
  if (!n) throw new AuthError("Name fehlt.");
  if (!e.includes("@")) throw new AuthError("E-Mail ist ungültig.");
  if (password.length < 6) throw new AuthError("Passwort mindestens 6 Zeichen.");

  const users = readUsers();
  if (users.some((u) => u.email === e)) {
    throw new AuthError("Für diese E-Mail gibt es schon ein Konto. Bitte einloggen.");
  }
  const user: StoredUser = {
    id: crypto.randomUUID(),
    email: e,
    name: n,
    password,
  };
  writeUsers([...users, user]);
  const session: AuthSession = {
    user: { id: user.id, email: user.email, name: user.name },
    createdAt: new Date().toISOString(),
  };
  setSession(session);
  return session;
}

export function signOut(): void {
  setSession(null);
}

export function updateProfile(patch: { name?: string; email?: string }): AuthSession {
  const session = getSession();
  if (!session) throw new AuthError("Nicht angemeldet.");
  const nextUser: AuthUser = {
    ...session.user,
    name: patch.name?.trim() || session.user.name,
    email: patch.email?.trim().toLowerCase() || session.user.email,
  };
  const users = readUsers();
  const idx = users.findIndex((u) => u.id === session.user.id);
  if (idx >= 0) {
    users[idx] = { ...users[idx]!, ...nextUser };
    writeUsers(users);
  }
  const next: AuthSession = { ...session, user: nextUser };
  setSession(next);
  return next;
}
