import type { VercelRequest, VercelResponse } from "@vercel/node";
import { isAuthorizedCron } from "../../lib/auth.js";
import { reconcileStalePaymentsAndHolds } from "../../lib/domain/payment.js";

export default async function handler(
  request: VercelRequest,
  response: VercelResponse,
): Promise<void> {
  if (request.method !== "GET" && request.method !== "POST") {
    response.setHeader("Allow", "GET, POST");
    response.status(405).json({ error: "Method not allowed." });
    return;
  }

  if (!isAuthorizedCron(request)) {
    response.status(401).json({ error: "Unauthorized." });
    return;
  }

  try {
    const summary = await reconcileStalePaymentsAndHolds();
    response.status(200).json({ ok: true, ...summary });
  } catch (error: unknown) {
    console.error("Reconciliation error:", error);
    response.status(500).json({ error: "Reconciliation failed." });
  }
}
