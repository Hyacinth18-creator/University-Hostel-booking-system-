export type UnitHoldStatus = "available" | "held" | "occupied";

export interface RoomImage {
  src: string;
  alt: string;
  credit: string;
  source?: string;
  isIllustrative?: boolean;
}

export interface HostelInfo {
  name: string;
  area: string;
  distanceToCampus: string;
}

export interface RoomUnit {
  id: number;
  room_number: string;
  available: boolean;
  status?: UnitHoldStatus;
  hold_expires_at?: string;
  features: string[];
}

export interface Room {
  id: number;
  name: string;
  room_type?: string;
  price: number;
  capacity?: number;
  description: string;
  hostel?: HostelInfo;
  images?: RoomImage[];
  units: RoomUnit[];
}

export interface BookingSelection {
  room: Room;
  unit: RoomUnit;
}

export interface BookingConfirmation {
  bookingId: number;
  bookingRef: string;
  statusToken: string;
  expiresAt: string;
  studentName: string;
  phone: string;
  selection: BookingSelection;
}

export interface BookingData {
  name: string;
  phone: string;
  room_id: number;
  reg_no?: string;
  idempotency_key?: string;
}

export type BookingStatus =
  | "pending_stk"
  | "awaiting_payment"
  | "confirmed"
  | "expired"
  | "failed"
  | "cancelled"
  | "needs_review";

export interface BookingResponse {
  booking_id: number;
  booking_ref: string;
  status_token: string;
  status: BookingStatus;
  expires_at: string;
  customer_message: string;
}

export interface BookingStatusResponse {
  booking_id: number;
  booking_ref: string;
  status: BookingStatus;
  payment_status: string | null;
  failure_reason: string | null;
  confirmation_code: string | null;
  mpesa_receipt: string | null;
  expires_at: string;
  confirmed_at: string | null;
  student_name?: string;
  phone_masked?: string;
  amount_kes?: number;
  room?: {
    id: number;
    name: string;
    room_number: string;
    price: number;
    features: string[];
    hostel_name: string | null;
  };
}

export interface AdminBookingItem {
  id: number;
  public_ref: string;
  student_name: string;
  student_reg_no: string | null;
  phone: string;
  amount_kes: number;
  status: BookingStatus;
  failure_reason: string | null;
  confirmation_code: string | null;
  checked_in_at: string | null;
  hold_expires_at: string;
  confirmed_at: string | null;
  created_at: string;
  room_id: number;
  room_number: string;
  room_name: string;
  hostel_name: string | null;
  payment_status: string | null;
  mpesa_receipt: string | null;
}
