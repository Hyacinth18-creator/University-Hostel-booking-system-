import type {
  BookingData,
  BookingResponse,
  BookingStatusResponse,
  Room,
} from "./types";

const USE_MOCK = import.meta.env.VITE_USE_MOCK === "true";
const MOCK_ROOMS: Room[] = [
  {
    id: 1,
    name: "Maple Single",
    price: 1000,
    description: "A quiet, private room with the essentials for focused study and restful nights.",
    units: [
      { id: 1, room_number: "A101", available: true, features: ["Single bed", "Study desk", "Wardrobe", "Wi-Fi"] },
      { id: 2, room_number: "A102", available: true, features: ["Single bed", "Study desk", "Wardrobe", "Wi-Fi"] },
      { id: 3, room_number: "A103", available: false, features: ["Single bed", "Study desk", "Wardrobe", "Wi-Fi"] },
    ],
  },
  {
    id: 4,
    name: "Cedar Twin",
    price: 1500,
    description: "A light-filled shared room with space to study, store your things and unwind.",
    units: [
      { id: 4, room_number: "B201", available: true, features: ["Two single beds", "Shared study desk", "Wardrobe", "Wi-Fi"] },
      { id: 5, room_number: "B202", available: false, features: ["Two single beds", "Shared study desk", "Wardrobe", "Wi-Fi"] },
      { id: 6, room_number: "B203", available: true, features: ["Two single beds", "Shared study desk", "Wardrobe", "Wi-Fi"] },
    ],
  },
  {
    id: 7,
    name: "Acacia Studio",
    price: 2200,
    description: "A spacious private studio with an ensuite bathroom and extra room to make your own.",
    units: [
      { id: 7, room_number: "C301", available: true, features: ["Double bed", "Study desk", "Wardrobe", "Ensuite bathroom", "Wi-Fi"] },
      { id: 8, room_number: "C302", available: false, features: ["Double bed", "Study desk", "Wardrobe", "Ensuite bathroom", "Wi-Fi"] },
      { id: 9, room_number: "C303", available: true, features: ["Double bed", "Study desk", "Wardrobe", "Ensuite bathroom", "Wi-Fi"] },
    ],
  },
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
