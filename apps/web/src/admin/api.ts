import { apiOrigin } from "../api-origin";
import { env } from "../env";

import { AdminApiError } from "./types";
import type { AdminEventType, AdminEventTypeInput, AdminTrainer } from "./types";

const TOKEN_KEY = "kalenda_admin_token";

export function getStoredToken(): string | null {
  try {
    return sessionStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function storeToken(token: string): void {
  sessionStorage.setItem(TOKEN_KEY, token);
}

export function clearToken(): void {
  sessionStorage.removeItem(TOKEN_KEY);
}

export async function adminFetch<T>(path: string, token: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${apiOrigin(env.VITE_API_URL)}/api${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      ...(init?.headers ?? {}),
    },
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { detail?: string };
    throw new AdminApiError(
      res.status,
      typeof body.detail === "string" ? body.detail : `Anfrage fehlgeschlagen (${res.status})`,
    );
  }
  return res.json() as Promise<T>;
}

export async function verifyAdminToken(token: string): Promise<void> {
  await adminFetch<unknown>("/admin/eventtypes", token);
}

export async function listAdminEventTypes(token: string): Promise<AdminEventType[]> {
  return adminFetch<AdminEventType[]>("/admin/eventtypes", token);
}

export async function createAdminEventType(
  token: string,
  input: AdminEventTypeInput,
): Promise<AdminEventType> {
  return adminFetch<AdminEventType>("/admin/eventtypes", token, {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function updateAdminEventType(
  token: string,
  slug: string,
  input: AdminEventTypeInput,
): Promise<AdminEventType> {
  return adminFetch<AdminEventType>(`/admin/eventtypes/${encodeURIComponent(slug)}`, token, {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}

export async function listAdminTrainers(token: string): Promise<AdminTrainer[]> {
  return adminFetch<AdminTrainer[]>("/admin/trainers", token);
}
