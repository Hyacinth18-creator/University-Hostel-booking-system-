export interface RoomUnit {
  id: number;
  room_number: string;
  available: boolean;
  features: string[];
}

export interface Room {
  id: number;
  name: string;
  price: number;
  description: string;
  units: RoomUnit[];
}

export interface BookingSelection {
  room: Room;
  unit: RoomUnit;
}

export interface BookingConfirmation {
  bookingId: number;
  studentName: string;
  phone: string;
  selection: BookingSelection;
}

export interface BookingData {
  name: string;
  phone: string;
  room_id: number;
}

export type BookingStatus = "pending" | "paid" | "failed";

export interface BookingResponse {
  booking_id: number;
}

export interface BookingStatusResponse {
  status: BookingStatus;
}
