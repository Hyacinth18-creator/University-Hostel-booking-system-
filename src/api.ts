import type {
  AdminBookingItem,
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
    room_type: "Single",
    price: 1000,
    capacity: 1,
    description:
      "A calm, private room with the essentials for focused study and restful nights.",
    hostel: {
      name: "Mwembe Crest Residence",
      area: "Mwembe, Kisii",
      distanceToCampus: "6 min walk to Main Gate",
    },
    images: [
      {
        src: "/images/room-maple-single.jpg",
        alt: "Illustrative preview of a Maple Single student room",
        credit: "Illustrative architectural preview",
        isIllustrative: true,
      },
      {
        src: "/images/kisii-campus-housing.jpg",
        alt: "Residential flats near Kisii University College Town Campus",
        credit: "Moshe Njema · CC BY-SA 2.0",
        source: "https://commons.wikimedia.org/wiki/File:Kisii_is_boom_town.jpg",
        isIllustrative: false,
      },
    ],
    units: [
      { id: 1, room_number: "A101", available: true, status: "available", features: ["Single bed", "Study desk", "Wardrobe", "Wi-Fi"] },
      { id: 2, room_number: "A102", available: true, status: "available", features: ["Single bed", "Study desk", "Wardrobe", "Wi-Fi"] },
      { id: 3, room_number: "A103", available: false, status: "occupied", features: ["Single bed", "Study desk", "Wardrobe", "Wi-Fi"] },
    ],
  },
  {
    id: 4,
    name: "Cedar Twin",
    room_type: "Twin",
    price: 1500,
    capacity: 2,
    description:
      "A light-filled shared room with space to study, store your things, and unwind.",
    hostel: {
      name: "Kisii Town Campus Annex",
      area: "Kisii Town",
      distanceToCampus: "4 min walk to Town Campus",
    },
    images: [
      {
        src: "/images/room-cedar-twin.jpg",
        alt: "Illustrative preview of a Cedar Twin shared room",
        credit: "Illustrative architectural preview",
        isIllustrative: true,
      },
      {
        src: "/images/kisii-campus-housing.jpg",
        alt: "Flats near Kisii University College Town Campus",
        credit: "Moshe Njema · CC BY-SA 2.0",
        source: "https://commons.wikimedia.org/wiki/File:Kisii_is_boom_town.jpg",
        isIllustrative: false,
      },
    ],
    units: [
      { id: 4, room_number: "B201", available: true, status: "available", features: ["Two single beds", "Shared study desk", "Wardrobe", "Wi-Fi"] },
      { id: 5, room_number: "B202", available: false, status: "occupied", features: ["Two single beds", "Shared study desk", "Wardrobe", "Wi-Fi"] },
      { id: 6, room_number: "B203", available: true, status: "available", features: ["Two single beds", "Shared study desk", "Wardrobe", "Wi-Fi"] },
    ],
  },
  {
    id: 7,
    name: "Acacia Studio",
    room_type: "Studio",
    price: 2200,
    capacity: 1,
    description:
      "A spacious private studio with an ensuite bathroom and extra room to make your own.",
    hostel: {
      name: "Nyaura Heights Studios",
      area: "Nyaura, Kisii",
      distanceToCampus: "8 min walk to Main Campus",
    },
    images: [
      {
        src: "/images/room-maple-single.jpg",
        alt: "Illustrative preview of an Acacia Studio ensuite room",
        credit: "Illustrative architectural preview",
        isIllustrative: true,
      },
      {
        src: "/images/kisii-campus-housing.jpg",
        alt: "Residential flats near Kisii University College Town Campus",
        credit: "Moshe Njema · CC BY-SA 2.0",
        source: "https://commons.wikimedia.org/wiki/File:Kisii_is_boom_town.jpg",
        isIllustrative: false,
      },
    ],
    units: [
      { id: 7, room_number: "C301", available: true, status: "available", features: ["Double bed", "Study desk", "Wardrobe", "Ensuite bathroom", "Wi-Fi"] },
      { id: 8, room_number: "C302", available: false, status: "occupied", features: ["Double bed", "Study desk", "Wardrobe", "Ensuite bathroom", "Wi-Fi"] },
      { id: 9, room_number: "C303", available: true, status: "available", features: ["Double bed", "Study desk", "Wardrobe", "Ensuite bathroom", "Wi-Fi"] },
    ],
  },
];

interface MockBookingRecord {
  id: number;
  ref: string;
  token: string;
  name: string;
  phone: string;
  roomId: number;
  createdAt: number;
  expiresAt: string;
}

const mockBookings = new Map<string, MockBookingRecord>();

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
    return MOCK_ROOMS.map((room) => ({
      ...room,
      units: room.units.map((u) => ({ ...u })),
    }));
  }

  return requestJson<Room[]>("/api/rooms");
}

export async function bookRoom(data: BookingData): Promise<BookingResponse> {
  if (USE_MOCK) {
    const id = Date.now();
    const ref = `KSI-${String(id).slice(-6)}`;
    const token = `mock-${id}`;
    const expiresAt = new Date(Date.now() + 5 * 60_000).toISOString();
    mockBookings.set(ref, {
      id,
      ref,
      token,
      name: data.name,
      phone: data.phone,
      roomId: data.room_id,
      createdAt: Date.now(),
      expiresAt,
    });
    return {
      booking_id: id,
      booking_ref: ref,
      status_token: token,
      status: "awaiting_payment",
      expires_at: expiresAt,
      customer_message: "Check your phone and enter your M-Pesa PIN (Mock Preview).",
    };
  }

  return requestJson<BookingResponse>("/api/book", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
}

export async function getBookingStatus(
  refOrId: string | number,
  statusToken: string,
): Promise<BookingStatusResponse> {
  if (USE_MOCK) {
    const key = String(refOrId);
    const rec = mockBookings.get(key);
    if (!rec) {
      throw new Error("Booking not found.");
    }
    const elapsed = Date.now() - rec.createdAt;
    const isConfirmed = elapsed >= 5500;
    const room = MOCK_ROOMS.find((r) => r.units.some((u) => u.id === rec.roomId));
    const unit = room?.units.find((u) => u.id === rec.roomId);
    if (isConfirmed && unit) {
      unit.available = false;
      unit.status = "occupied";
    }
    return {
      booking_id: rec.id,
      booking_ref: rec.ref,
      status: isConfirmed ? "confirmed" : "awaiting_payment",
      payment_status: isConfirmed ? "succeeded" : "stk_accepted",
      failure_reason: null,
      confirmation_code: isConfirmed ? `KSU-${unit?.room_number ?? "A101"}-MOCK` : null,
      mpesa_receipt: isConfirmed ? "QWE8MOCK91" : null,
      expires_at: rec.expiresAt,
      confirmed_at: isConfirmed ? new Date().toISOString() : null,
      student_name: rec.name,
      phone_masked: `${rec.phone.slice(0, 4)} **** ${rec.phone.slice(-3)}`,
      amount_kes: room?.price ?? 1000,
      room: room && unit
        ? {
            id: unit.id,
            name: room.name,
            room_number: unit.room_number,
            price: room.price,
            features: unit.features,
            hostel_name: room.hostel?.name ?? null,
          }
        : undefined,
    };
  }

  return requestJson<BookingStatusResponse>(
    `/api/booking/${encodeURIComponent(refOrId)}`,
    {
      headers: { Authorization: `Bearer ${statusToken}` },
    },
  );
}

export async function lookupBooking(
  bookingRef: string,
  phone: string,
): Promise<{ booking: BookingStatusResponse; status_token: string }> {
  if (USE_MOCK) {
    const rec = mockBookings.get(bookingRef.trim().toUpperCase());
    if (!rec) {
      throw new Error("No mock booking found with that reference.");
    }
    const status = await getBookingStatus(rec.ref, rec.token);
    return { booking: status, status_token: rec.token };
  }

  return requestJson<{ booking: BookingStatusResponse; status_token: string }>(
    "/api/booking/lookup",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ booking_ref: bookingRef, phone }),
    },
  );
}

export async function adminGetBookings(
  adminKey: string,
  statusFilter = "",
): Promise<AdminBookingItem[]> {
  const qs = statusFilter ? `?status=${encodeURIComponent(statusFilter)}` : "";
  return requestJson<AdminBookingItem[]>(`/api/admin/bookings${qs}`, {
    headers: { "x-admin-key": adminKey },
  });
}

export async function adminUpdateBooking(
  adminKey: string,
  bookingId: number,
  action: "check_in" | "resolve_confirm" | "release",
): Promise<{ ok: boolean }> {
  return requestJson<{ ok: boolean }>("/api/admin/bookings", {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      "x-admin-key": adminKey,
    },
    body: JSON.stringify({ booking_id: bookingId, action }),
  });
}

export async function adminToggleRoom(
  adminKey: string,
  roomId: number,
  available: boolean,
): Promise<{ id: number; room_number: string; available: boolean }> {
  return requestJson<{ id: number; room_number: string; available: boolean }>(
    "/api/admin/rooms",
    {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        "x-admin-key": adminKey,
      },
      body: JSON.stringify({ room_id: roomId, available }),
    },
  );
}
