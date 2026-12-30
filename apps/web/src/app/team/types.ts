/** Multi-user light (Epic 10) — Admin vs Host only. */

export type UserRole = "admin" | "host";

export type MemberStatus = "active" | "invited" | "disabled";

export type TeamMember = {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  status: MemberStatus;
  createdAt: string;
};

export const ROLE_LABELS: Record<UserRole, string> = {
  admin: "Admin",
  host: "Host",
};

export const STATUS_LABELS: Record<MemberStatus, string> = {
  active: "Aktiv",
  invited: "Eingeladen",
  disabled: "Deaktiviert",
};
