export type HostBooking = {
  id: string;
  event_type_slug: string;
  event_type_title: string;
  start: string;
  end: string;
  guest_name: string;
  guest_email: string;
  notes: string;
  answers: Record<string, string>;
  status: string;
  trainer_name: string | null;
  created_at: string;
};

export type BookingBucket = "upcoming" | "past" | "cancelled";

export type BookingSource = "api" | "fixture";
