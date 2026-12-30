/** Sample host. Not a live client. The desk is local to this folder. */
const KalendaData = {
  host: {
    name: "Studio Linde",
    person: "Mara Lind",
    email: "mara@studio-linde.at",
    city: "Wien",
    monogram: "SL",
  },
  events: [
    { slug: "erstgespraech", name: "Erstgespräch", summary: "Kennenlernen, Ziel und ob die Zusammenarbeit passt.", minutes: 30, where: "Video", price: "" },
    { slug: "stunde", name: "Trainingsstunde", summary: "Eine Stunde im Studio. Kraft, die in den Alltag passt.", minutes: 60, where: "Studio Wien", price: "90 €" },
    { slug: "checkin", name: "Check-in", summary: "Kurzes Nachfassen zwischen den Einheiten.", minutes: 20, where: "Telefon", price: "" },
  ],
  bookings: [
    { id: "b1", who: "Anna Berger", email: "anna@example.com", slug: "stunde", event: "Trainingsstunde", day: "2026-12-15", time: "10:30", status: "bestaetigt" },
    { id: "b2", who: "Lea Hofmann", email: "lea@example.com", slug: "erstgespraech", event: "Erstgespräch", day: "2026-12-16", time: "09:00", status: "bestaetigt" },
    { id: "b3", who: "Jonas Kranz", email: "jonas@example.com", slug: "checkin", event: "Check-in", day: "2026-12-18", time: "11:00", status: "wartet" },
  ],
  zones: [
    ["Europe/Vienna", "Wien"],
    ["Europe/Berlin", "Berlin"],
    ["Europe/Zurich", "Zürich"],
    ["Europe/London", "London"],
    ["UTC", "UTC"],
  ],
};
