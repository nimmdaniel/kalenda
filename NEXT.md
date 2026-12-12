# NEXT.md — my-app (kalenda)

## Als Nächstes
1. ~~Buchungsseite `/b/<slug>`~~ erledigt (`apps/web/src/routes/b.$slug.tsx`, lokal getestet auf :3001).
2. **Admin-Minimal**: Event-Typen anlegen/bearbeiten (aktuell nur per SQL-Insert). Dafür Auth auf Admin-Router-Gruppe (Gateway-Token bzw. Firebase Auth).
3. **GCal-Service-Account hinterlegen** (`GCAL_SERVICE_ACCOUNT_FILE`), wenn `CALENDAR_BACKEND=gcal` produktiv genutzt werden soll; calcurse bleibt default/fallback.
4. **E-Mail-Bestätigung + Reminder** (Transactional-Mail) nach Buchung/Storno.
5. **Deploy**: Web → Firebase Hosting, API → Cloud Run, DB → Supabase (`DATABASE_URL` umstellen), öffentlich über Tailscale-Funnel-Pfad.

## Offen / später (OSS/B2B)
- Multi-Tenant (Organisationen, pro Tenant eigener Kalender/OAuth), Stripe-Zahlung, DSGVO-Seiten, Lizenz klären.
