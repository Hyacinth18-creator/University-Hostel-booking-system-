export interface Room {
  id: number;
  name: string;
  price: number;
  available: boolean;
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
