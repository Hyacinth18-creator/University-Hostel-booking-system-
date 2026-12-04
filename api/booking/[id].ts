import type { VercelRequest, VercelResponse } from "@vercel/node";
import { extractBearerOrQueryToken } from "../../lib/auth.js";
import {
  BookingDomainError,
  getAuthorizedBookingStatus,
} from "../../lib/domain/booking.js";

export default async function handler(
  request: VercelRequest,
  response: VercelResponse,
): Promise<void> {
  if (request.method !== "GET") {
    response.setHeader("Allow", "GET");
    response.status(405).json({ error: "Method not allowed." });
    return;
  }

  const idParam = request.query.id;
  const refOrId = Array.isArray(idParam) ? idParam[0] : idParam;
  if (typeof refOrId !== "string" || !refOrId.trim()) {
    response.status(400).json({ error: "A valid booking reference or id is required." });
    return;
  }

  const token = extractBearerOrQueryToken(request, "token");

  try {
    const detail = await getAuthorizedBookingStatus(refOrId.trim(), token, true);
    response.setHeader("Cache-Control", "no-store");
    response.status(200).json(detail);
  } catch (error: unknown) {
    if (error instanceof BookingDomainError) {
      response.status(error.statusCode).json({ error: error.message });
      return;
    }
    console.error("Could not load booking status:", error);
    response.status(500).json({ error: "Could not load booking status." });
  }
}
