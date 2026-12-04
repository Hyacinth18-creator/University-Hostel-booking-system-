import type { VercelRequest, VercelResponse } from "@vercel/node";
import { getPool } from "../lib/db.js";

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
    const result = await getPool().query(
      "SELECT id, name, price, available FROM rooms ORDER BY id",
    );
    response.status(200).json(result.rows);
  } catch (error: unknown) {
    console.error("Could not load rooms:", error);
    response.status(500).json({ error: "Could not load rooms." });
  }
}
