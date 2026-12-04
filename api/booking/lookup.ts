import type { VercelRequest, VercelResponse } from "@vercel/node";
import {
  BookingDomainError,
  lookupBookingByRefAndPhone,
} from "../../lib/domain/booking.js";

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
  if (
    !isRecord(body) ||
    typeof body.booking_ref !== "string" ||
    !body.booking_ref.trim() ||
    typeof body.phone !== "string" ||
    !body.phone.trim()
  ) {
    response.status(400).json({
      error: "Provide your booking reference (e.g. KSI-A1B2C3) and phone number or last 4 digits.",
    });
    return;
  }

  try {
    const result = await lookupBookingByRefAndPhone(
      body.booking_ref,
      body.phone,
    );
    response.status(200).json(result);
  } catch (error: unknown) {
    if (error instanceof BookingDomainError) {
      response.status(error.statusCode).json({ error: error.message });
      return;
    }
    console.error("Booking lookup error:", error);
    response.status(500).json({ error: "Could not look up booking." });
  }
}
