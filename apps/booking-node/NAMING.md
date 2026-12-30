# Namen im Buchungsdienst

Diese Datei erklärt die Namen, damit nicht verwechselt wird, was was ist.

| Name im Repo | Was es ist |
| --- | --- |
| `booking-node` (Ordner, Vercel-Service) | Der Buchungsdienst innerhalb von kalenda. Er läuft als Node-Service im Projekt `kalenda`. |
| `@kalenda/booking-node` (Paketname) | Der Name dieses Dienstes in `package.json`. |
| `@ordinatio/scheduling` (npm) | Die eigentliche Buchungs-Engine (Regeln, Verfügbarkeiten, Termine). Sie kommt als Bibliothek, nicht aus diesem Repo. |
| Schema `ordinatio` | Das Datenbank-Schema, in dem die Engine im Produktionspfad ihre Tabellen hält. |
| `kalenda_ordinatio_preview` | Die Testdatenbank für den Preview-Pfad. |

Kurz: **Ordinatio ist die Engine, booking-node ist der Dienst in kalenda, der sie benutzt.**

Umbenennen ist noch nicht geplant, weil Vercel-Routen und das Deploy von den Ordnernamen abhängen.
