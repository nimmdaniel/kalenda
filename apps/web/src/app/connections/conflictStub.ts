/**
 * Booking-page conflict stub (Epic 8.5).
 * Marks free slots as blocked when connected calendars opt into conflict checking.
 * Deterministic mock busy pattern — no real CalDAV read yet.
 */

import type { Slot } from "../../booking/types";
import { conflictCheckingConnections, loadConnections } from "./store";
import type { CalendarConnection } from "./types";

export type SlotWithConflict = Slot & {
  blockedByCalendar: boolean;
  /** Short label for UI (calendar name). */
  blockedBy?: string;
};

/** Hours (local) treated as busy in the mock when conflict checking is on. */
const MOCK_BUSY_HOURS = new Set([10, 14]);

export function annotateSlotsWithConflicts(
  slots: Slot[],
  connections: CalendarConnection[] = loadConnections(),
): SlotWithConflict[] {
  const active = conflictCheckingConnections(connections);
  if (active.length === 0) {
    return slots.map((s) => ({ ...s, blockedByCalendar: false }));
  }
  const label = active.map((c) => c.name).join(", ");
  return slots.map((s) => {
    const hour = new Date(s.start).getHours();
    const blocked = MOCK_BUSY_HOURS.has(hour);
    return {
      ...s,
      blockedByCalendar: blocked,
      blockedBy: blocked ? label : undefined,
    };
  });
}

export function hasActiveConflictChecking(
  connections: CalendarConnection[] = loadConnections(),
): boolean {
  return conflictCheckingConnections(connections).length > 0;
}

export function conflictBannerText(
  connections: CalendarConnection[] = loadConnections(),
): string | null {
  const active = conflictCheckingConnections(connections);
  if (active.length === 0) return null;
  if (active.length === 1) {
    return `Einige Zeiten sind durch „${active[0]!.name}“ blockiert.`;
  }
  return `Einige Zeiten sind durch ${active.length} verbundene Kalender blockiert.`;
}
