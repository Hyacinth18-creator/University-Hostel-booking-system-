import { getPool } from "../db.js";
import type { Room, RoomImage, UnitHoldStatus } from "../../src/types.js";

interface InventoryRow {
  id: number;
  hostel_id: number | null;
  hostel_name: string | null;
  hostel_area: string | null;
  distance_to_campus: string | null;
  name: string;
  room_type: string;
  room_number: string;
  price: number;
  capacity: number;
  description: string;
  features: string[];
  image_urls: RoomImage[] | null;
  available: boolean;
  active: boolean;
  active_booking_status: string | null;
  hold_expires_at: string | null;
}

export async function listRoomsInventory(): Promise<Room[]> {
  const result = await getPool().query<InventoryRow>(
    `SELECT
       r.id,
       r.hostel_id,
       h.name AS hostel_name,
       h.area AS hostel_area,
       h.distance_to_campus,
       r.name,
       r.room_type,
       r.room_number,
       r.price,
       r.capacity,
       r.description,
       r.features,
       r.image_urls,
       r.available,
       r.active,
       b.status AS active_booking_status,
       b.hold_expires_at::text AS hold_expires_at
     FROM rooms r
     LEFT JOIN hostels h ON h.id = r.hostel_id
     LEFT JOIN LATERAL (
       SELECT status, hold_expires_at
       FROM bookings
       WHERE room_id = r.id
         AND (
           status = 'confirmed'
           OR (status IN ('pending_stk', 'awaiting_payment') AND hold_expires_at > NOW())
         )
       ORDER BY created_at DESC
       LIMIT 1
     ) b ON TRUE
     WHERE r.active = TRUE
     ORDER BY r.price ASC, r.name ASC, r.room_number ASC`,
  );

  const roomsByType = new Map<string, Room>();

  for (const row of result.rows) {
    const key = `${row.hostel_id ?? 0}\u0000${row.name}\u0000${row.price}`;
    let room = roomsByType.get(key);

    if (!room) {
      room = {
        id: row.id,
        name: row.name,
        room_type: row.room_type,
        price: row.price,
        capacity: row.capacity,
        description: row.description,
        hostel: row.hostel_name
          ? {
              name: row.hostel_name,
              area: row.hostel_area ?? "Kisii",
              distanceToCampus: row.distance_to_campus ?? "Near Kisii University",
            }
          : undefined,
        images: Array.isArray(row.image_urls) ? row.image_urls : [],
        units: [],
      };
      roomsByType.set(key, room);
    }

    let unitStatus: UnitHoldStatus = "available";
    if (!row.available || row.active_booking_status === "confirmed") {
      unitStatus = "occupied";
    } else if (
      row.active_booking_status === "pending_stk" ||
      row.active_booking_status === "awaiting_payment"
    ) {
      unitStatus = "held";
    }

    room.units.push({
      id: row.id,
      room_number: row.room_number,
      available: unitStatus === "available",
      status: unitStatus,
      hold_expires_at: unitStatus === "held" ? row.hold_expires_at ?? undefined : undefined,
      features: row.features,
    });
  }

  return Array.from(roomsByType.values());
}
