import type {
  BookingData,
  BookingResponse,
  BookingStatusResponse,
  Room,
} from "./types";

const USE_MOCK = import.meta.env.VITE_USE_MOCK === "true";
const MOCK_ROOMS: Room[] = [
  { id: 1, name: "Maple Single", price: 1000, available: true },
  { id: 2, name: "Cedar Twin", price: 1500, available: true },
  { id: 3, name: "Acacia Studio", price: 2200, available: true },
  { id: 4, name: "Hillview Ensuite", price: 2800, available: false },
  { id: 5, name: "Garden Shared", price: 1200, available: true },
  { id: 6, name: "Courtyard Single", price: 1800, available: true },
];
const mockBookings = new Map<number, number>();

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, init);
  } catch {
    throw new Error("Could not reach the server. Check your connection and try again.");
  }

  let payload: unknown;
  try {
    payload = (await response.json()) as unknown;
  } catch {
    throw new Error("The server returned an invalid response.");
  }

  if (!response.ok) {
    const message =
      isRecord(payload) && typeof payload.error === "string"
        ? payload.error
        : `Request failed (${response.status}).`;
    throw new Error(message);
  }

  return payload as T;
}

export async function getRooms(): Promise<Room[]> {
  if (USE_MOCK) {
    return MOCK_ROOMS.map((room) => ({ ...room }));
  }

  return requestJson<Room[]>("/api/rooms");
}

export async function bookRoom(data: BookingData): Promise<BookingResponse> {
  if (USE_MOCK) {
    const bookingId = Date.now();
    mockBookings.set(bookingId, Date.now());
    return { booking_id: bookingId };
  }

  return requestJson<BookingResponse>("/api/book", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
}

export async function getBookingStatus(
  id: number,
): Promise<BookingStatusResponse> {
  if (USE_MOCK) {
    const createdAt = mockBookings.get(id);
    if (createdAt === undefined) {
      throw new Error("Booking not found.");
    }
    return { status: Date.now() - createdAt >= 6000 ? "paid" : "pending" };
  }

  return requestJson<BookingStatusResponse>(
    `/api/booking/${encodeURIComponent(id)}`,
  );
}
