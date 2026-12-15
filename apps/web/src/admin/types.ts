export type WeeklyWindow = { day: number; start: string; end: string };

export type DateOverride = {
  date: string;
  kind: "closed" | "custom";
  windows: { start: string; end: string }[];
};

export type IntakeField = {
  key: string;
  label: string;
  type: "text" | "textarea" | "select";
  required: boolean;
  options: string[];
};

export type AdminEventType = {
  id: string;
  slug: string;
  title: string;
  description: string;
  duration_minutes: number;
  buffer_minutes: number;
  weekly_windows: WeeklyWindow[];
  date_overrides?: DateOverride[];
  min_lead_hours: number;
  max_bookings_per_day: number | null;
  intake_fields: IntakeField[];
  video_link: string;
  location_kind: "video" | "phone" | "in_person";
  location_text: string;
  price_cents?: number | null;
  collect_guest_phone?: boolean;
  assigned_trainer_ids: string[];
  active: boolean;
  follow_up_slug?: string;
};

export type AdminEventTypeInput = Omit<AdminEventType, "id">;

export type AdminTrainer = {
  id: string;
  name: string;
  email: string;
  active: boolean;
  calcurse_data_dir: string;
  gcal_calendar_id: string;
};

export class AdminApiError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
    this.name = "AdminApiError";
  }
}
