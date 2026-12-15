export type IntakeField = {
  key: string;
  label: string;
  type: "text" | "textarea" | "select";
  required: boolean;
  options?: string[];
};

import type { HostBrandingPublic } from "../branding/types";

export type EventTypePublic = {
  id?: string;
  slug: string;
  title: string;
  description: string;
  duration_minutes: number;
  buffer_minutes?: number;
  price_cents?: number | null;
  location_kind?: string;
  location_label?: string;
  video_hint?: string;
  intake_fields?: IntakeField[];
  collect_guest_phone?: boolean;
  follow_up_slug?: string;
  follow_up_title?: string;
  follow_up_duration_minutes?: number | null;
  follow_up_price_cents?: number | null;
  branding: HostBrandingPublic;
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
