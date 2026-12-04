import type { VercelRequest, VercelResponse } from "@vercel/node";
import { getPool } from "../../lib/db.js";

export default async function handler(
  request: VercelRequest,
  response: VercelResponse,
): Promise<void> {
  if (request.method !== "GET") {
    response.setHeader("Allow", "GET");
    response.status(405).json({ error: "Method not allowed." });
    return;
  }

  const id = request.query.id;
  if (
    typeof id !== "string" ||
    !/^[1-9]\d*$/.test(id) ||
    !Number.isSafeInteger(Number(id))
  ) {
    response.status(400).json({ error: "A valid booking id is required." });
    return;
  }

  try {
    const result = await getPool().query(
      "SELECT status FROM bookings WHERE id = $1",
      [id],
    );
    if (result.rowCount === 0) {
      response.status(404).json({ error: "Booking not found." });
      return;
    }

    response.status(200).json({ status: result.rows[0].status });
  } catch (error: unknown) {
    console.error("Could not load booking status:", error);
    response.status(500).json({ error: "Could not load booking status." });
  }
}
