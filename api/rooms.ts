import type { VercelRequest, VercelResponse } from "@vercel/node";
import { getPool } from "../lib/db.js";
import type { Room } from "../src/types.js";

interface RoomRow {
  id: number;
  name: string;
  room_number: string;
  price: number;
  description: string;
  available: boolean;
  features: string[];
}

export default async function handler(
  request: VercelRequest,
  response: VercelResponse,
): Promise<void> {
  if (request.method !== "GET") {
    response.setHeader("Allow", "GET");
    response.status(405).json({ error: "Method not allowed." });
    return;
  }

  try {
    const result = await getPool().query<RoomRow>(
      `SELECT id, name, room_number, price, description, available, features
       FROM rooms
       ORDER BY name, room_number`,
    );
    const roomsByType = new Map<string, Room>();

    for (const row of result.rows) {
      const roomTypeKey = `${row.name}\u0000${row.price}`;
      let room = roomsByType.get(roomTypeKey);
      if (!room) {
        room = {
          id: row.id,
          name: row.name,
          price: row.price,
          description: row.description,
          units: [],
        };
        roomsByType.set(roomTypeKey, room);
      }

      room.units.push({
        id: row.id,
        room_number: row.room_number,
        available: row.available,
        features: row.features,
      });
    }

    response.status(200).json(Array.from(roomsByType.values()));
  } catch (error: unknown) {
    console.error("Could not load rooms:", error);
    response.status(500).json({ error: "Could not load rooms." });
  }
}
