import { apiOrigin } from "../api-origin";
import { env } from "../env";

import type { HostBrandingPublic } from "./types";

export async function fetchPublicHostBranding(): Promise<HostBrandingPublic> {
  const res = await fetch(`${apiOrigin(env.VITE_API_URL)}/api/booking/branding`);
  if (!res.ok) throw new Error(`Branding (${res.status})`);
  return res.json() as Promise<HostBrandingPublic>;
}

export async function fetchAdminBranding(token: string): Promise<HostBrandingPublic> {
  const res = await fetch(`${apiOrigin(env.VITE_API_URL)}/api/admin/branding`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error(`Branding (${res.status})`);
  return res.json() as Promise<HostBrandingPublic>;
}

export async function saveAdminBranding(
  token: string,
  body: HostBrandingPublic,
): Promise<HostBrandingPublic> {
  const res = await fetch(`${apiOrigin(env.VITE_API_URL)}/api/admin/branding`, {
    method: "PUT",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as { detail?: unknown };
    throw new Error(typeof data.detail === "string" ? data.detail : `Speichern fehlgeschlagen (${res.status})`);
  }
  return res.json() as Promise<HostBrandingPublic>;
}

export async function uploadAdminLogo(token: string, file: File): Promise<HostBrandingPublic> {
  const form = new FormData();
  form.append("file", file);
  const res = await fetch(`${apiOrigin(env.VITE_API_URL)}/api/admin/branding/logo`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: form,
  });
  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as { detail?: string };
    throw new Error(data.detail || `Upload fehlgeschlagen (${res.status})`);
  }
  return res.json() as Promise<HostBrandingPublic>;
}