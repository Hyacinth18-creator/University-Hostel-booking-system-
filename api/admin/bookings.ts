import type { VercelRequest, VercelResponse } from "@vercel/node";
import { generateConfirmationCode, isAuthorizedAdmin } from "../../lib/auth.js";
import { getPool, withTransaction } from "../../lib/db.js";
import { logPaymentEvent } from "../../lib/domain/payment.js";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export default async function handler(
  request: VercelRequest,
  response: VercelResponse,
): Promise<void> {
  if (!isAuthorizedAdmin(request)) {
    response.status(401).json({ error: "Admin authorization required." });
    return;
  }

  if (request.method === "GET") {
    try {
      const statusFilter =
        typeof request.query.status === "string" && request.query.status.trim()
          ? request.query.status.trim()
          : null;

      const result = await getPool().query(
        `SELECT
           b.id,
           b.public_ref,
           b.student_name,
           b.student_reg_no,
           b.phone,
           b.amount_kes,
           b.status,
           b.failure_reason,
           b.confirmation_code,
           b.checked_in_at::text,
           b.hold_expires_at::text,
           b.confirmed_at::text,
           b.created_at::text,
           r.id AS room_id,
           r.room_number,
           r.name AS room_name,
           h.name AS hostel_name,
           p.status AS payment_status,
           p.mpesa_receipt
         FROM bookings b
         JOIN rooms r ON r.id = b.room_id
         LEFT JOIN hostels h ON h.id = r.hostel_id
         LEFT JOIN LATERAL (
           SELECT status, mpesa_receipt
           FROM payments
           WHERE booking_id = b.id
           ORDER BY created_at DESC
           LIMIT 1
         ) p ON TRUE
         WHERE ($1::text IS NULL OR b.status = $1)
         ORDER BY b.created_at DESC
         LIMIT 100`,
        [statusFilter],
      );

      response.setHeader("Cache-Control", "no-store");
      response.status(200).json(result.rows);
    } catch (error: unknown) {
      console.error("Admin bookings list error:", error);
      response.status(500).json({ error: "Could not load bookings." });
    }
    return;
  }

  if (request.method === "PATCH") {
    const body: unknown = request.body;
    if (
      !isRecord(body) ||
      typeof body.booking_id !== "number" ||
      !Number.isInteger(body.booking_id) ||
      typeof body.action !== "string"
    ) {
      response.status(400).json({ error: "Provide booking_id and action ('check_in' | 'resolve_confirm' | 'release')." });
      return;
    }

    const bookingId = body.booking_id;
    const action = body.action;

    try {
      await withTransaction(async (client) => {
        const res = await client.query<{
          id: number;
          room_id: number;
          status: string;
          confirmation_code: string | null;
          room_number: string;
        }>(
          `SELECT b.id, b.room_id, b.status, b.confirmation_code, r.room_number
           FROM bookings b
           JOIN rooms r ON r.id = b.room_id
           WHERE b.id = $1
           FOR UPDATE OF b`,
          [bookingId],
        );

        if (res.rowCount === 0) {
          throw new Error("NOT_FOUND");
        }
        const booking = res.rows[0];

        if (action === "check_in") {
          if (booking.status !== "confirmed") {
            throw new Error("ONLY_CONFIRMED_CAN_CHECK_IN");
          }
          await client.query(
            `UPDATE bookings SET checked_in_at = NOW(), updated_at = NOW() WHERE id = $1`,
            [booking.id],
          );
          await logPaymentEvent(client, booking.id, null, "ADMIN_CHECK_IN", {});
          return;
        }

        if (action === "resolve_confirm") {
          const code =
            booking.confirmation_code ?? generateConfirmationCode(booking.room_number);
          await client.query(
            `UPDATE bookings
             SET status = 'confirmed',
                 confirmation_code = $2,
                 failure_reason = NULL,
                 confirmed_at = COALESCE(confirmed_at, NOW()),
                 updated_at = NOW()
             WHERE id = $1`,
            [booking.id, code],
          );
          await client.query(`UPDATE rooms SET available = FALSE WHERE id = $1`, [
            booking.room_id,
          ]);
          await logPaymentEvent(client, booking.id, null, "ADMIN_RESOLVED_CONFIRM", {
            confirmationCode: code,
          });
          return;
        }

        if (action === "release") {
          await client.query(
            `UPDATE bookings
             SET status = 'cancelled',
                 failure_reason = 'Released by hostel administration.',
                 updated_at = NOW()
             WHERE id = $1`,
            [booking.id],
          );
          await client.query(`UPDATE rooms SET available = TRUE WHERE id = $1`, [
            booking.room_id,
          ]);
          await logPaymentEvent(client, booking.id, null, "ADMIN_RELEASED_UNIT", {});
          return;
        }

        throw new Error("INVALID_ACTION");
      });

      response.status(200).json({ ok: true });
    } catch (error: unknown) {
      if (error instanceof Error) {
        if (error.message === "NOT_FOUND") {
          response.status(404).json({ error: "Booking not found." });
          return;
        }
        if (error.message === "ONLY_CONFIRMED_CAN_CHECK_IN") {
          response.status(409).json({ error: "Only confirmed bookings can be checked in." });
          return;
        }
        if (error.message === "INVALID_ACTION") {
          response.status(400).json({ error: "Unsupported admin action." });
          return;
        }
      }
      console.error("Admin booking update error:", error);
      response.status(500).json({ error: "Could not update booking." });
    }
    return;
  }

  response.setHeader("Allow", "GET, PATCH");
  response.status(405).json({ error: "Method not allowed." });
}
