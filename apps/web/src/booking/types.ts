export type IntakeField = {
  key: string;
  label: string;
  type: "text" | "textarea" | "select";
  required: boolean;
  options?: string[];
};

export type EventTypePublic = {
  slug: string;
  title: string;
  description: string;
  duration_minutes: number;
  price_cents?: number | null;
  location?: string | null;
  intake_fields?: IntakeField[];
};

export type Slot = {
  start: string;
  end: string;
};

export type Booking = {
  id: string;
  start: string;
  end: string;
  guest_name: string;
  guest_email: string;
  status: string;
  cancel_token: string;
  event_type_slug?: string;
  video_url?: string | null;
  payment_status?: string;
  checkout_url?: string | null;
};

export class BookingApiError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
    this.name = "BookingApiError";
  }
}

export type CreateBookingInput = {
  event_type_slug: string;
  start: string;
  guest_name: string;
  guest_email: string;
  notes: string;
  tz: string;
  answers: Record<string, string>;
};

export type BookingSource = "api" | "fixture";
