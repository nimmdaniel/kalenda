# Kalenda — manuelle Release-QA

Diese Checkliste ist für eine Staging-Instanz mit Testdaten gedacht. Keine echten
Gastdaten oder Live-Zahlungen verwenden. Für Zahlungen ausschließlich Stripe-Testmodus
und einen Test-Webhook verwenden. Zugangstokens nur in den vorgesehenen Eingabefeldern
einsetzen, nie in URLs oder Screenshots.

## Gast und Admin — Happy Path

- [ ] 1. Staging-URL, Commit und Browser notieren; sicherstellen, dass keine Live-Daten verwendet werden.
- [ ] 2. `/api/health` und `/api/health/ready` aufrufen; Prozess und Datenbank müssen bereit sein.
- [ ] 3. `/app/` öffnen und das Admin-Token im vorgesehenen Feld eingeben.
- [ ] 4. `/app/event-types` öffnen; vorhandene Event-Typen und ihre Dauer, Preis- und Ortsangaben prüfen.
- [ ] 5. Einen eindeutig benannten QA-Event-Typ anlegen, aktivieren und mit Test-Verfügbarkeit speichern.
- [ ] 6. Seite neu laden und prüfen, dass der Event-Typ unverändert gespeichert ist.
- [ ] 7. Den öffentlichen `/b/<slug>`-Link in einem privaten Browserfenster öffnen.
- [ ] 8. Datum und Zeitzone prüfen; einen freien Slot auswählen.
- [ ] 9. Formular mit Testname, kontrollierter Testadresse und gültigen Pflichtangaben ausfüllen.
- [ ] 10. Buchung absenden; Bestätigungsseite, Terminzeit und Status prüfen.
- [ ] 11. ICS-Datei laden und Terminzeit, Dauer und Zeitzone prüfen.
- [ ] 12. Verwaltungslink öffnen; Buchung und Status müssen der Bestätigungsseite entsprechen.
- [ ] 13. Über den Gast-Verwaltungslink stornieren und den stornierten Status prüfen.
- [ ] 14. Verfügbarkeit neu laden; der stornierte Slot muss wieder frei sein.
- [ ] 15. Den Slot erneut buchen, um Wiederbuchung nach der Stornierung zu bestätigen.
- [ ] 16. In `/app/bookings` die Testbuchung finden, Detailansicht öffnen und als Admin stornieren.
- [ ] 17. `/app/analytics` öffnen. Den aktuellen Buchungs-Analytics-Stand festhalten; Vercel-Seitenaufrufe sind kein Ersatz für Issue #29.
- [ ] 18. Einen bezahlten QA-Event-Typ im Stripe-Testmodus öffnen und eine Buchung bis zur Checkout-Seite starten.
- [ ] 19. Vor der Testzahlung `pending` prüfen; nach erfolgreicher Testzahlung `paid` und genau eine Bestätigung prüfen.
- [ ] 20. Eine zweite Test-Checkout-Session ablaufen lassen und `checkout.session.expired` zustellen; Buchung muss storniert und der Kalenderslot frei werden.
- [ ] 21. Den abgelaufenen Checkout erneut zustellen; Status darf nicht auf bezahlt zurückspringen und kein zweiter Kalendereintrag entstehen.
- [ ] 22. QA-Daten entfernen oder deaktivieren und den Durchgang mit Datum, Commit und offenen Punkten dokumentieren.

## Fehlerfälle

- [ ] 1. Unbekannter Event-Slug: verständliche 404-Antwort, keine Fixture-Daten und keine Buchung.
- [ ] 2. Bereits belegten Slot direkt erneut absenden: 409-Antwort, bestehende Buchung bleibt unverändert.
- [ ] 3. Ungültigen oder abgelaufenen Verwaltungs-Token öffnen: sichere Fehlermeldung ohne Buchungsdetails.
- [ ] 4. Falsches Admin-Token verwenden: Zugriff verweigert; keine Admin-Daten werden angezeigt.
- [ ] 5. Im Staging einen ungültig signierten Stripe-Webhook zustellen: 400-Antwort; Zahlung und Buchungsstatus bleiben unverändert.

## Ergebnis

- Datum / Commit / Staging-URL:
- Durchgeführt von:
- Fehler oder Abweichungen (Issue-Link):
