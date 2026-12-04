import type { VercelRequest, VercelResponse } from "@vercel/node";
import { listRoomsInventory } from "../lib/domain/inventory.js";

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
    const rooms = await listRoomsInventory();
    response.setHeader("Cache-Control", "no-store");
    response.status(200).json(rooms);
  } catch (error: unknown) {
    console.error("Could not load rooms:", error);
    response.status(500).json({ error: "Could not load rooms." });
  }
}
