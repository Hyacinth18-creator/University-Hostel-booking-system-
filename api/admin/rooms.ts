import type { VercelRequest, VercelResponse } from "@vercel/node";
import { isAuthorizedAdmin } from "../../lib/auth.js";
import { getPool } from "../../lib/db.js";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export default async function handler(
  request: VercelRequest,
  response: VercelResponse,
): Promise<void> {
  if (request.method !== "PATCH") {
    response.setHeader("Allow", "PATCH");
    response.status(405).json({ error: "Method not allowed." });
    return;
  }

  if (!isAuthorizedAdmin(request)) {
    response.status(401).json({ error: "Admin authorization required." });
    return;
  }

  const body: unknown = request.body;
  if (
    !isRecord(body) ||
    typeof body.room_id !== "number" ||
    !Number.isInteger(body.room_id) ||
    typeof body.available !== "boolean"
  ) {
    response.status(400).json({ error: "Provide room_id (integer) and available (boolean)." });
    return;
  }

  try {
    const result = await getPool().query(
      `UPDATE rooms SET available = $2 WHERE id = $1 RETURNING id, room_number, available`,
      [body.room_id, body.available],
    );
    if (result.rowCount === 0) {
      response.status(404).json({ error: "Room unit not found." });
      return;
    }
    response.status(200).json(result.rows[0]);
  } catch (error: unknown) {
    console.error("Admin room update error:", error);
    response.status(500).json({ error: "Could not update room unit." });
  }
}
