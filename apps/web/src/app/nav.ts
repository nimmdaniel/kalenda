export type AppNavItem = {
  to: string;
  label: string;
  description: string;
};

/** Primary sidebar / mobile nav — every link must resolve to a live route. */
export const APP_NAV: AppNavItem[] = [
  {
    to: "/app",
    label: "Übersicht",
    description: "Dashboard und nächste Schritte",
  },
  {
    to: "/app/bookings",
    label: "Buchungen",
    description: "Kommende und vergangene Termine",
  },
  {
    to: "/app/event-types",
    label: "Event-Typen",
    description: "Buchbare Angebote",
  },
  {
    to: "/app/embed",
    label: "Embed",
    description: "Website-Integration",
  },
  {
    to: "/app/analytics",
    label: "Analytics",
    description: "Aufrufe und Conversion",
  },
  {
    to: "/app/team",
    label: "Team",
    description: "Nutzer, Rollen (Admin / Host)",
  },
  {
    to: "/app/settings",
    label: "Einstellungen",
    description: "Profil, Marke, Kalender, Notifications",
  },
];

