import type { VercelRequest, VercelResponse } from "@vercel/node";
import { isValidPhone } from "../lib/validate.js";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export default function handler(
  request: VercelRequest,
  response: VercelResponse,
): void {
  if (request.method !== "POST") {
    response.setHeader("Allow", "POST");
    response.status(405).json({ error: "Method not allowed." });
    return;
  }

  const body: unknown = request.body;
  if (
    !isRecord(body) ||
    typeof body.name !== "string" ||
    body.name.trim().length === 0 ||
    typeof body.room_id !== "number" ||
    !Number.isInteger(body.room_id) ||
    body.room_id < 1 ||
    typeof body.phone !== "string" ||
    !isValidPhone(body.phone)
  ) {
    response.status(400).json({ error: "Provide a name, room_id, and valid phone number." });
    return;
  }

  // TODO: Create the booking and initiate Daraja STK Push after validation.
  // TODO: Lock the room row in a transaction and enforce a five-minute pending hold
  //       to prevent two students from booking the same room concurrently.
  response.status(501).json({ error: "Booking is not implemented yet." });
}
