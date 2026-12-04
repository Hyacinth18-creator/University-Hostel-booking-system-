import type { VercelRequest, VercelResponse } from "@vercel/node";
import { isAuthorizedCallback } from "../lib/auth.js";
import { processStkCallback } from "../lib/domain/payment.js";

export default async function handler(
  request: VercelRequest,
  response: VercelResponse,
): Promise<void> {
  if (request.method !== "POST") {
    response.setHeader("Allow", "POST");
    response.status(405).json({ error: "Method not allowed." });
    return;
  }

  if (!isAuthorizedCallback(request)) {
    response.status(403).json({ error: "Unauthorized callback." });
    return;
  }

  try {
    const result = await processStkCallback(request.body);
    if (!result.accepted) {
      response.status(400).json({ ResultCode: 1, ResultDesc: result.reason ?? "Invalid payload" });
      return;
    }
    response.status(200).json({ ResultCode: 0, ResultDesc: "Accepted" });
  } catch (error: unknown) {
    console.error("Callback processing error:", error);
    // Return 500 so Daraja can retry if transient DB failure occurred
    response.status(500).json({ ResultCode: 1, ResultDesc: "Transient processing error" });
  }
}
