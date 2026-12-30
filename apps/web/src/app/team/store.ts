/**
 * Team members store (Epic 10) — localStorage mock invites.
 */

import type { AuthUser } from "../../auth/session";
import type { MemberStatus, TeamMember, UserRole } from "./types";

const STORAGE_KEY = "kalenda_team_members";

/** Invite mock password — shown once in UI; not a real mail flow. */
export const INVITE_TEMP_PASSWORD = "changeme123";

export function loadMembers(): TeamMember[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.map(normalizeMember).filter(Boolean) as TeamMember[];
  } catch {
    return [];
  }
}

export function saveMembers(list: TeamMember[]): void {
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify(list.map((m) => normalizeMember(m)).filter(Boolean)),
  );
}

function isRole(v: unknown): v is UserRole {
  return v === "admin" || v === "host";
}

function isStatus(v: unknown): v is MemberStatus {
  return v === "active" || v === "invited" || v === "disabled";
}

export function normalizeMember(raw: unknown): TeamMember | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  if (typeof o.id !== "string" || !o.id.trim()) return null;
  if (typeof o.email !== "string" || !o.email.includes("@")) return null;
  return {
    id: o.id.trim(),
    name: typeof o.name === "string" && o.name.trim() ? o.name.trim() : o.email,
    email: o.email.trim().toLowerCase(),
    role: isRole(o.role) ? o.role : "host",
    status: isStatus(o.status) ? o.status : "active",
    createdAt: typeof o.createdAt === "string" ? o.createdAt : new Date().toISOString(),
  };
}

/** Ensure the signed-in user exists in the team list (first user → admin). */
export function ensureMemberFromSession(user: AuthUser): TeamMember[] {
  const list = loadMembers();
  const idx = list.findIndex((m) => m.id === user.id || m.email === user.email);
  if (idx >= 0) {
    const cur = list[idx]!;
    list[idx] = {
      ...cur,
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role ?? cur.role,
      status: cur.status === "invited" ? "active" : cur.status,
    };
    saveMembers(list);
    return list;
  }
  const isFirst = list.filter((m) => m.status !== "disabled").length === 0;
  const member: TeamMember = {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role ?? (isFirst ? "admin" : "host"),
    status: "active",
    createdAt: new Date().toISOString(),
  };
  const next = [...list, member];
  saveMembers(next);
  return next;
}

export function getMember(userId: string): TeamMember | null {
  return loadMembers().find((m) => m.id === userId) ?? null;
}

export function countActiveMembers(): number {
  return loadMembers().filter((m) => m.status !== "disabled").length;
}

export type InviteInput = {
  name: string;
  email: string;
  role: UserRole;
};

export type InviteResult =
  | { ok: true; member: TeamMember; tempPassword: string }
  | { ok: false; error: string };

export function validateInvite(input: InviteInput): string | null {
  if (!input.name.trim()) return "Name ist erforderlich.";
  const email = input.email.trim().toLowerCase();
  if (!email.includes("@")) return "E-Mail ist ungültig.";
  if (!isRole(input.role)) return "Rolle ungültig.";
  if (loadMembers().some((m) => m.email === email && m.status !== "disabled")) {
    return "Diese E-Mail ist schon im Team.";
  }
  return null;
}

/**
 * Creates a team member + auth user stub (via callback to avoid circular imports).
 * Caller persists the auth password record.
 */
export function addInvitedMember(
  input: InviteInput,
  createAuthUser: (user: {
    id: string;
    name: string;
    email: string;
    role: UserRole;
    password: string;
  }) => void,
): InviteResult {
  const err = validateInvite(input);
  if (err) return { ok: false, error: err };
  const id = crypto.randomUUID();
  const email = input.email.trim().toLowerCase();
  const member: TeamMember = {
    id,
    name: input.name.trim(),
    email,
    role: input.role,
    status: "invited",
    createdAt: new Date().toISOString(),
  };
  createAuthUser({
    id,
    name: member.name,
    email,
    role: member.role,
    password: INVITE_TEMP_PASSWORD,
  });
  saveMembers([...loadMembers(), member]);
  return { ok: true, member, tempPassword: INVITE_TEMP_PASSWORD };
}

export function updateMember(
  id: string,
  patch: Partial<Pick<TeamMember, "role" | "status" | "name">>,
): TeamMember[] {
  const next = loadMembers().map((m) => {
    if (m.id !== id) return m;
    return normalizeMember({ ...m, ...patch }) ?? m;
  });
  saveMembers(next);
  return next;
}

export function removeMember(id: string, currentUserId: string): { ok: true } | { ok: false; error: string } {
  if (id === currentUserId) return { ok: false, error: "Du kannst dich nicht selbst entfernen." };
  const list = loadMembers();
  const target = list.find((m) => m.id === id);
  if (!target) return { ok: false, error: "Nutzer nicht gefunden." };
  const admins = list.filter((m) => m.role === "admin" && m.status === "active");
  if (target.role === "admin" && admins.length <= 1 && target.status === "active") {
    return { ok: false, error: "Letzter Admin kann nicht entfernt werden." };
  }
  saveMembers(list.filter((m) => m.id !== id));
  return { ok: true };
}
