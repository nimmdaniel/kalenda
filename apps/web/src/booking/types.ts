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
  video_link?: string | null;
  intake_fields?: IntakeField[];
  collect_guest_phone?: boolean;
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
  guest_phone?: string | null;
  guest_timezone?: string;
  status: string;
  cancel_token: string;
  public_token?: string;
  event_type_slug?: string;
  video_url?: string | null;
  payment_status?: string;
  checkout_url?: string | null;
  trainer_name?: string | null;
};

export class BookingApiError extends Error {
  readonly status: number;
  readonly fieldErrors?: Record<string, string>;

  constructor(status: number, message: string, fieldErrors?: Record<string, string>) {
    super(message);
    this.status = status;
    this.name = "BookingApiError";
    this.fieldErrors = fieldErrors;
  }
}

export type CreateBookingInput = {
  event_type_slug: string;
  start: string;
  guest_name: string;
  guest_email: string;
  guest_phone?: string;
  notes: string;
  tz: string;
  answers: Record<string, string>;
  privacy_accepted?: boolean;
  website?: string;
};

export type PublicCreateBookingBody = {
  start: string;
  guest_name: string;
  guest_email: string;
  guest_phone?: string;
  guest_note: string;
  tz: string;
  privacy_accepted: boolean;
  website: string;
  answers: Record<string, string>;
};

export type BookingSource = "api" | "fixture";
