import type { VercelRequest, VercelResponse } from "@vercel/node";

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

  const requestBody: unknown = request.body;
  const body = isRecord(requestBody) ? requestBody.Body : undefined;
  const stkCallback = isRecord(body) ? body.stkCallback : undefined;
  if (isRecord(stkCallback)) {
    // TODO: Match CheckoutRequestID, verify the paid amount, and update the
    // booking and room in a transaction before confirming payment.
  }

  response.status(200).json({ ResultCode: 0, ResultDesc: "Accepted" });
}
