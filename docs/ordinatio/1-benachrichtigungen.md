# Ordinatio 1: Benachrichtigungen über die Engine

Issue: #442

Schritt 1: Ist-Zustand, Abnahme und offene Fragen werden hier ausgearbeitet. Quelle: Issue #442.

## Erste Erkenntnisse (aus dem installierten Paket 0.14.0)

- `scheduleNotifications(db, appointmentId, baseUrl?, { excludeTriggers?, brand? })` legt die geplanten Mails für einen Termin an.
- `queueImmediateNotification(db, appointmentId, trigger, baseUrl?, { brand? })` verschickt sofort (z. B. Bestätigung).
- `processPendingNotifications(db, sender, { batchSize?, retry?, workerId?, ... })` ist der Worker. Er braucht einen `sender`, den die Host-Anwendung liefert.
- `cancelPendingNotifications` räumt bei Stornierung auf.
- Die Host-Anwendung stellt den `sender` bereit. Bei kalenda wäre das der bestehende Versand (`google-delivery.mjs`), über `adaptersToCallbacks` verdrahtet.

## Offene Fragen für die Ausarbeitung

1. Wer ruft `processPendingNotifications` periodisch auf? Auf Cloud Run oder Vercel braucht es einen Cron oder Worker-Lauf.
2. Ersetzt Ordinatio den bisherigen Versand vollständig oder nur die Planung? Die alte Mail-Logik darf nicht doppelt senden.
3. Testempfänger: Wie bleibt der Testmodus (`KALENDA_NODE_TEST_RECIPIENT`) erhalten?
