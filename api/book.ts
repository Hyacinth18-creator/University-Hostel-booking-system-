import type { VercelRequest, VercelResponse } from "@vercel/node";
import {
  BookingDomainError,
  createBookingAndInitiateStk,
} from "../lib/domain/booking.js";
import {
  isNonEmptyString,
  isPositiveInt,
  normalizeKenyanPhone,
  sanitizeRegNo,
} from "../lib/validate.js";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export default async function handler(
  request: VercelRequest,
  response: VercelResponse,
): Promise<void> {
  if (request.method !== "POST") {
    response.setHeader("Allow", "POST");
    response.status(405).json({ error: "Method not allowed." });
    return;
  }

  const body: unknown = request.body;
  if (!isRecord(body)) {
    response.status(400).json({ error: "Invalid JSON request body." });
    return;
  }

  if (!isNonEmptyString(body.name, 2, 120)) {
    response.status(400).json({ error: "Provide your full name (at least 2 characters)." });
    return;
  }

  if (!isPositiveInt(body.room_id)) {
    response.status(400).json({ error: "Provide a valid room unit id." });
    return;
  }

  const normalizedPhone =
    typeof body.phone === "string" ? normalizeKenyanPhone(body.phone) : null;
  if (!normalizedPhone) {
    response.status(400).json({
      error: "Provide a valid Kenyan M-Pesa number (e.g. 0712345678 or 254712345678).",
    });
    return;
  }

  const regNo = sanitizeRegNo(body.reg_no);
  if (typeof body.reg_no === "string" && body.reg_no.trim() && !regNo) {
    response.status(400).json({
      error: "Student registration number may only contain letters, numbers, '/' and '-'.",
    });
    return;
  }

  const idempotencyKey =
    typeof body.idempotency_key === "string" && body.idempotency_key.trim().length <= 64
      ? body.idempotency_key.trim()
      : undefined;

  try {
    const result = await createBookingAndInitiateStk({
      name: body.name.trim(),
      phone: normalizedPhone,
      roomId: body.room_id,
      regNo,
      idempotencyKey,
    });
    response.status(201).json(result);
  } catch (error: unknown) {
    if (error instanceof BookingDomainError) {
      response.status(error.statusCode).json({ error: error.message });
      return;
    }
    console.error("Booking creation error:", error);
    response.status(500).json({ error: "Could not process your booking right now." });
  }
}
