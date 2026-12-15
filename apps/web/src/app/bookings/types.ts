export type HostBooking = {
  id: string;
  event_type_slug: string;
  event_type_title: string;
  start: string;
  end: string;
  guest_name: string;
  guest_email: string;
  guest_phone?: string | null;
  guest_timezone?: string;
  notes: string;
  answers: Record<string, string>;
  status: string;
  trainer_name: string | null;
  video_url?: string | null;
  cancel_token?: string | null;
  cancel_reason?: string | null;
  cancelled_at?: string | null;
  created_at: string;
  follow_up_prompt?: boolean;
  follow_up_slug?: string;
  follow_up_title?: string;
};

export type HostBookingList = {
  items: HostBooking[];
  next_cursor: string | null;
  counts?: { upcoming: number; past: number; cancelled: number };
};

export type BookingBucket = "upcoming" | "past" | "cancelled";

export type BookingSource = "api" | "fixture";
