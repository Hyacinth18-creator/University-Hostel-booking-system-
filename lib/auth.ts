import crypto from "node:crypto";
import type { VercelRequest } from "@vercel/node";

export function generateStatusToken(): string {
  return crypto.randomBytes(24).toString("base64url");
}

export function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token, "utf8").digest("hex");
}

export function timingSafeEqualString(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function generatePublicRef(): string {
  const suffix = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `KSI-${suffix}`;
}

export function generateConfirmationCode(roomNumber: string): string {
  const cleanRoom = roomNumber.replace(/[^A-Z0-9]/gi, "").toUpperCase();
  const suffix = crypto.randomBytes(2).toString("hex").toUpperCase();
  return `KSU-${cleanRoom}-${suffix}`;
}

export function extractBearerOrQueryToken(
  request: VercelRequest,
  queryKey = "token",
): string | null {
  const auth = request.headers.authorization;
  if (typeof auth === "string" && auth.toLowerCase().startsWith("bearer ")) {
    const token = auth.slice(7).trim();
    if (token) return token;
  }
  const q = request.query[queryKey];
  if (typeof q === "string" && q.trim()) {
    return q.trim();
  }
  return null;
}

export function isAuthorizedCallback(request: VercelRequest): boolean {
  const expected = process.env.CALLBACK_SECRET;
  if (!expected) {
    // Allow if no secret is configured in local sandbox, but require in production
    return process.env.NODE_ENV !== "production";
  }
  const tokenParam = request.query.token;
  const candidate = Array.isArray(tokenParam) ? tokenParam[0] : tokenParam;
  if (typeof candidate !== "string" || !candidate) return false;
  return timingSafeEqualString(candidate, expected);
}

export function isAuthorizedAdmin(request: VercelRequest): boolean {
  const expected = process.env.ADMIN_API_KEY;
  if (!expected) return false;
  const headerKey = request.headers["x-admin-key"];
  const bearer = extractBearerOrQueryToken(request, "admin_key");
  const candidate = typeof headerKey === "string" ? headerKey : bearer;
  if (!candidate) return false;
  return timingSafeEqualString(candidate, expected);
}

export function isAuthorizedCron(request: VercelRequest): boolean {
  const expected = process.env.CRON_SECRET;
  if (!expected) return false;
  const token = extractBearerOrQueryToken(request, "secret");
  if (!token) return false;
  return timingSafeEqualString(token, expected);
}
