import crypto from "node:crypto";
import { getPool, withTransaction } from "../db.js";
import {
  generatePublicRef,
  generateStatusToken,
  hashToken,
  timingSafeEqualString,
} from "../auth.js";
import { stkPush } from "../daraja.js";
import { logPaymentEvent, reconcileSinglePayment } from "./payment.js";

export class BookingDomainError extends Error {
  readonly statusCode: number;

  constructor(message: string, statusCode: number) {
    super(message);
    this.name = "BookingDomainError";
    this.statusCode = statusCode;
  }
}

export interface CreateBookingInput {
  name: string;
  phone: string;
  roomId: number;
  regNo?: string | null;
  idempotencyKey?: string;
}

export interface CreateBookingResult {
  booking_id: number;
  booking_ref: string;
  status_token: string;
  status: string;
  expires_at: string;
  customer_message: string;
}

export interface BookingDetailResult {
  booking_id: number;
  booking_ref: string;
  status: string;
  payment_status: string | null;
  failure_reason: string | null;
  confirmation_code: string | null;
  mpesa_receipt: string | null;
  expires_at: string;
  confirmed_at: string | null;
  student_name: string;
  phone_masked: string;
  amount_kes: number;
  room: {
    id: number;
    name: string;
    room_number: string;
    price: number;
    features: string[];
    hostel_name: string | null;
  };
}

function maskPhone(phone: string): string {
  if (phone.length < 7) return phone;
  return `${phone.slice(0, 4)} **** ${phone.slice(-3)}`;
}

export async function createBookingAndInitiateStk(
  input: CreateBookingInput,
): Promise<CreateBookingResult> {
  const idempotencyKey =
    input.idempotencyKey?.trim() || crypto.randomUUID();
  const statusToken = generateStatusToken();
  const statusTokenHash = hashToken(statusToken);
  const publicRef = generatePublicRef();

  // Check if idempotency key already created a payment/booking
  const existingPay = await getPool().query<{
    booking_id: number;
    public_ref: string;
    status: string;
    hold_expires_at: string;
  }>(
    `SELECT p.booking_id, b.public_ref, b.status, b.hold_expires_at::text
     FROM payments p
     JOIN bookings b ON b.id = p.booking_id
     WHERE p.idempotency_key = $1`,
    [idempotencyKey],
  );
  if (existingPay.rowCount && existingPay.rows[0]) {
    throw new BookingDomainError(
      `Duplicate booking submission detected (reference ${existingPay.rows[0].public_ref}). Use "Track booking" to check its status.`,
      409,
    );
  }

  const created = await withTransaction(async (client) => {
    // Lock the room row first to serialize concurrent booking attempts
    const roomRes = await client.query<{
      id: number;
      name: string;
      room_number: string;
      price: number;
      available: boolean;
      active: boolean;
    }>(
      `SELECT id, name, room_number, price, available, active
       FROM rooms
       WHERE id = $1
       FOR UPDATE`,
      [input.roomId],
    );

    if (roomRes.rowCount === 0 || !roomRes.rows[0].active) {
      throw new BookingDomainError("Selected room unit was not found.", 404);
    }
    const room = roomRes.rows[0];
    if (!room.available) {
      throw new BookingDomainError(
        `Room ${room.room_number} is already occupied.`,
        409,
      );
    }

    // Expire any elapsed holds on this unit before checking active holds
    await client.query(
      `UPDATE bookings
       SET status = 'expired',
           failure_reason = COALESCE(failure_reason, 'Hold expired before payment completed.'),
           updated_at = NOW()
       WHERE room_id = $1
         AND status IN ('pending_stk', 'awaiting_payment')
         AND hold_expires_at <= NOW()`,
      [room.id],
    );

    const activeRes = await client.query<{ id: number; status: string }>(
      `SELECT id, status
       FROM bookings
       WHERE room_id = $1
         AND status IN ('pending_stk', 'awaiting_payment', 'confirmed')
       LIMIT 1`,
      [room.id],
    );

    if ((activeRes.rowCount ?? 0) > 0) {
      const existingStatus = activeRes.rows[0].status;
      throw new BookingDomainError(
        existingStatus === "confirmed"
          ? `Room ${room.room_number} has just been booked.`
          : `Room ${room.room_number} is temporarily held by another student completing payment. Please try another unit or check back in a few minutes.`,
        409,
      );
    }

    const bookingRes = await client.query<{
      id: number;
      hold_expires_at: string;
    }>(
      `INSERT INTO bookings (
         public_ref, status_token_hash, room_id, student_name, student_reg_no,
         phone, amount_kes, status, hold_expires_at
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, 'pending_stk', NOW() + INTERVAL '5 minutes')
       RETURNING id, hold_expires_at::text`,
      [
        publicRef,
        statusTokenHash,
        room.id,
        input.name,
        input.regNo ?? null,
        input.phone,
        room.price,
      ],
    );
    const booking = bookingRes.rows[0];

    const paymentRes = await client.query<{ id: number }>(
      `INSERT INTO payments (booking_id, idempotency_key, phone, amount_kes, status)
       VALUES ($1, $2, $3, $4, 'initiated')
       RETURNING id`,
      [booking.id, idempotencyKey, input.phone, room.price],
    );

    await logPaymentEvent(client, booking.id, paymentRes.rows[0].id, "STK_REQUESTED", {
      roomId: room.id,
      roomNumber: room.room_number,
      amountKes: room.price,
    });

    return {
      bookingId: booking.id,
      paymentId: paymentRes.rows[0].id,
      amountKes: room.price,
      holdExpiresAt: booking.hold_expires_at,
    };
  });

  // Initiate Daraja STK Push outside the DB transaction lock
  try {
    const stkRes = await stkPush(input.phone, created.amountKes, publicRef);

    if (stkRes.ResponseCode === "0" && stkRes.CheckoutRequestID) {
      await withTransaction(async (client) => {
        await client.query(
          `UPDATE payments
           SET status = 'stk_accepted',
               merchant_request_id = $2,
               checkout_request_id = $3,
               next_reconcile_at = NOW() + INTERVAL '45 seconds',
               updated_at = NOW()
           WHERE id = $1`,
          [
            created.paymentId,
            stkRes.MerchantRequestID ?? null,
            stkRes.CheckoutRequestID,
          ],
        );
        await client.query(
          `UPDATE bookings
           SET status = 'awaiting_payment',
               updated_at = NOW()
           WHERE id = $1 AND status = 'pending_stk'`,
          [created.bookingId],
        );
        await logPaymentEvent(client, created.bookingId, created.paymentId, "STK_ACCEPTED", {
          checkoutRequestId: stkRes.CheckoutRequestID,
          merchantRequestId: stkRes.MerchantRequestID,
        });
      });

      return {
        booking_id: created.bookingId,
        booking_ref: publicRef,
        status_token: statusToken,
        status: "awaiting_payment",
        expires_at: created.holdExpiresAt,
        customer_message:
          stkRes.CustomerMessage ??
          "Check your phone and enter your M-Pesa PIN to complete your booking.",
      };
    }

    const rejectReason =
      stkRes.ResponseDescription ||
      "M-Pesa could not send the payment prompt. Please try again.";
    await withTransaction(async (client) => {
      await client.query(
        `UPDATE payments
         SET status = 'stk_rejected',
             result_desc = $2,
             updated_at = NOW()
         WHERE id = $1`,
        [created.paymentId, rejectReason],
      );
      await client.query(
        `UPDATE bookings
         SET status = 'failed',
             failure_reason = $2,
             updated_at = NOW()
         WHERE id = $1 AND status = 'pending_stk'`,
        [created.bookingId, rejectReason],
      );
      await logPaymentEvent(client, created.bookingId, created.paymentId, "STK_REJECTED", {
        responseCode: stkRes.ResponseCode,
        responseDescription: rejectReason,
      });
    });

    throw new BookingDomainError(rejectReason, 502);
  } catch (error: unknown) {
    if (error instanceof BookingDomainError) throw error;

    const message =
      error instanceof Error
        ? error.message
        : "Could not reach M-Pesa to send payment prompt.";
    await withTransaction(async (client) => {
      await client.query(
        `UPDATE payments
         SET status = 'stk_rejected',
             result_desc = $2,
             updated_at = NOW()
         WHERE id = $1 AND status = 'initiated'`,
        [created.paymentId, message],
      );
      await client.query(
        `UPDATE bookings
         SET status = 'failed',
             failure_reason = $2,
             updated_at = NOW()
         WHERE id = $1 AND status = 'pending_stk'`,
        [created.bookingId, message],
      );
      await logPaymentEvent(client, created.bookingId, created.paymentId, "STK_ERROR", {
        error: message,
      });
    });

    throw new BookingDomainError(
      "Could not initiate M-Pesa STK Push right now. Your room hold was released—please try again.",
      502,
    );
  }
}

interface BookingStatusQueryRow {
  id: number;
  public_ref: string;
  status_token_hash: string;
  status: string;
  failure_reason: string | null;
  confirmation_code: string | null;
  hold_expires_at: string;
  confirmed_at: string | null;
  student_name: string;
  phone: string;
  amount_kes: number;
  room_id: number;
  room_name: string;
  room_number: string;
  room_price: number;
  room_features: string[];
  hostel_name: string | null;
  payment_id: number | null;
  payment_status: string | null;
  mpesa_receipt: string | null;
  next_reconcile_at: string | null;
}

async function fetchBookingRow(refOrId: string): Promise<BookingStatusQueryRow | null> {
  const isNumericId = /^[1-9]\d*$/.test(refOrId);
  const whereClause = isNumericId ? "b.id = $1" : "UPPER(b.public_ref) = UPPER($1)";
  const param = isNumericId ? Number(refOrId) : refOrId;

  const res = await getPool().query<BookingStatusQueryRow>(
    `SELECT
       b.id,
       b.public_ref,
       b.status_token_hash,
       b.status,
       b.failure_reason,
       b.confirmation_code,
       b.hold_expires_at::text,
       b.confirmed_at::text,
       b.student_name,
       b.phone,
       b.amount_kes,
       r.id AS room_id,
       r.name AS room_name,
       r.room_number,
       r.price AS room_price,
       r.features AS room_features,
       h.name AS hostel_name,
       p.id AS payment_id,
       p.status AS payment_status,
       p.mpesa_receipt,
       p.next_reconcile_at::text
     FROM bookings b
     JOIN rooms r ON r.id = b.room_id
     LEFT JOIN hostels h ON h.id = r.hostel_id
     LEFT JOIN LATERAL (
       SELECT id, status, mpesa_receipt, next_reconcile_at
       FROM payments
       WHERE booking_id = b.id
       ORDER BY created_at DESC
       LIMIT 1
     ) p ON TRUE
     WHERE ${whereClause}
     LIMIT 1`,
    [param],
  );

  return res.rowCount ? res.rows[0] : null;
}

function mapRowToDetail(row: BookingStatusQueryRow): BookingDetailResult {
  return {
    booking_id: row.id,
    booking_ref: row.public_ref,
    status: row.status,
    payment_status: row.payment_status,
    failure_reason: row.failure_reason,
    confirmation_code: row.confirmation_code,
    mpesa_receipt: row.mpesa_receipt,
    expires_at: row.hold_expires_at,
    confirmed_at: row.confirmed_at,
    student_name: row.student_name,
    phone_masked: maskPhone(row.phone),
    amount_kes: row.amount_kes,
    room: {
      id: row.room_id,
      name: row.room_name,
      room_number: row.room_number,
      price: row.room_price,
      features: row.room_features,
      hostel_name: row.hostel_name,
    },
  };
}

export async function getAuthorizedBookingStatus(
  refOrId: string,
  token: string | null,
  allowReconcile = true,
): Promise<BookingDetailResult> {
  if (!token) {
    throw new BookingDomainError("Booking status token is required.", 401);
  }

  let row = await fetchBookingRow(refOrId);
  if (!row) {
    throw new BookingDomainError("Booking not found.", 404);
  }

  const candidateHash = hashToken(token);
  if (!timingSafeEqualString(candidateHash, row.status_token_hash)) {
    throw new BookingDomainError("Invalid booking status token.", 403);
  }

  // Trigger lazy Daraja STK Query reconciliation if payment is still pending past next_reconcile_at
  if (
    allowReconcile &&
    row.payment_id &&
    (row.status === "awaiting_payment" || row.status === "pending_stk") &&
    row.payment_status &&
    ["stk_accepted", "unknown"].includes(row.payment_status) &&
    row.next_reconcile_at &&
    new Date(row.next_reconcile_at).getTime() <= Date.now()
  ) {
    await reconcileSinglePayment(row.payment_id);
    row = (await fetchBookingRow(refOrId)) ?? row;
  }

  return mapRowToDetail(row);
}

export async function lookupBookingByRefAndPhone(
  publicRef: string,
  phoneOrLast4: string,
): Promise<{ booking: BookingDetailResult; status_token: string }> {
  const row = await fetchBookingRow(publicRef.trim());
  if (!row) {
    throw new BookingDomainError("No booking found with that reference.", 404);
  }

  const cleanInput = phoneOrLast4.trim().replace(/\D/g, "");
  const matchesPhone =
    cleanInput.length === 4
      ? row.phone.endsWith(cleanInput)
      : row.phone === cleanInput || row.phone.endsWith(cleanInput.slice(-9));

  if (!matchesPhone || cleanInput.length < 4) {
    throw new BookingDomainError("Reference and phone number do not match.", 403);
  }

  // Rotate a fresh capability token for this verified session
  const freshToken = generateStatusToken();
  await getPool().query(
    `UPDATE bookings SET status_token_hash = $2, updated_at = NOW() WHERE id = $1`,
    [row.id, hashToken(freshToken)],
  );

  return {
    booking: mapRowToDetail(row),
    status_token: freshToken,
  };
}
