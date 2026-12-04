import type { PoolClient } from "pg";
import { getPool, withTransaction } from "../db.js";
import { generateConfirmationCode } from "../auth.js";
import {
  classifyDarajaResultCode,
  parseStkCallback,
  stkPushQuery,
  type ParsedStkCallback,
} from "../daraja.js";
import { normalizeKenyanPhone } from "../validate.js";

interface PaymentRow {
  id: number;
  booking_id: number;
  phone: string;
  amount_kes: number;
  checkout_request_id: string | null;
  status: string;
  reconcile_attempts: number;
}

interface BookingRow {
  id: number;
  room_id: number;
  status: string;
  confirmation_code: string | null;
  room_number: string;
}

const TERMINAL_PAYMENT_STATUSES = new Set([
  "succeeded",
  "failed",
  "cancelled",
  "mismatch",
  "stk_rejected",
]);

export async function logPaymentEvent(
  client: PoolClient,
  bookingId: number | null,
  paymentId: number | null,
  eventType: string,
  payload: Record<string, unknown>,
): Promise<void> {
  await client.query(
    `INSERT INTO payment_events (booking_id, payment_id, event_type, payload)
     VALUES ($1, $2, $3, $4::jsonb)`,
    [bookingId, paymentId, eventType, JSON.stringify(payload)],
  );
}

export async function settlePaymentOutcome(
  client: PoolClient,
  payment: PaymentRow,
  outcome: {
    resultCode: number;
    resultDesc: string;
    amount: number | null;
    mpesaReceiptNumber: string | null;
    phoneNumber: string | null;
    transactionDate: string | null;
    rawPayload: unknown;
    source: "callback" | "reconcile";
  },
): Promise<{ settled: boolean; status: string }> {
  if (TERMINAL_PAYMENT_STATUSES.has(payment.status)) {
    await logPaymentEvent(
      client,
      payment.booking_id,
      payment.id,
      outcome.source === "callback" ? "CALLBACK_DUPLICATE" : "RECONCILE_SKIPPED_TERMINAL",
      { currentStatus: payment.status, resultCode: outcome.resultCode },
    );
    return { settled: false, status: payment.status };
  }

  const bookingResult = await client.query<BookingRow>(
    `SELECT b.id, b.room_id, b.status, b.confirmation_code, r.room_number
     FROM bookings b
     JOIN rooms r ON r.id = b.room_id
     WHERE b.id = $1
     FOR UPDATE OF b`,
    [payment.booking_id],
  );

  if (bookingResult.rowCount === 0) {
    throw new Error(`Booking ${payment.booking_id} not found during settlement.`);
  }
  const booking = bookingResult.rows[0];

  if (outcome.resultCode === 0) {
    // Verify paid amount matches expected booking amount
    if (outcome.amount !== null && outcome.amount !== payment.amount_kes) {
      await client.query(
        `UPDATE payments
         SET status = 'mismatch',
             result_code = $2,
             result_desc = $3,
             paid_amount_kes = $4,
             paid_phone = $5,
             mpesa_receipt = $6,
             transaction_date = $7,
             raw_callback = $8::jsonb,
             updated_at = NOW()
         WHERE id = $1`,
        [
          payment.id,
          outcome.resultCode,
          outcome.resultDesc,
          outcome.amount,
          outcome.phoneNumber,
          outcome.mpesaReceiptNumber,
          outcome.transactionDate,
          JSON.stringify(outcome.rawPayload ?? {}),
        ],
      );
      await client.query(
        `UPDATE bookings
         SET status = 'needs_review',
             failure_reason = $2,
             updated_at = NOW()
         WHERE id = $1`,
        [
          booking.id,
          `Paid amount (KES ${outcome.amount}) does not match room price (KES ${payment.amount_kes}).`,
        ],
      );
      await logPaymentEvent(client, booking.id, payment.id, "AMOUNT_MISMATCH", {
        expected: payment.amount_kes,
        actual: outcome.amount,
        receipt: outcome.mpesaReceiptNumber,
      });
      return { settled: true, status: "mismatch" };
    }

    // Check if phone number differs (log for audit without blocking valid payment)
    if (outcome.phoneNumber) {
      const normalizedPaidPhone = normalizeKenyanPhone(outcome.phoneNumber);
      if (normalizedPaidPhone && normalizedPaidPhone !== payment.phone) {
        await logPaymentEvent(client, booking.id, payment.id, "PHONE_MISMATCH_AUDIT", {
          expectedPhone: payment.phone,
          paidPhone: normalizedPaidPhone,
        });
      }
    }

    // Check whether this room can still be confirmed for this booking
    await client.query(`SELECT id FROM rooms WHERE id = $1 FOR UPDATE`, [booking.room_id]);
    const conflictResult = await client.query<{ id: number }>(
      `SELECT id
       FROM bookings
       WHERE room_id = $1
         AND id <> $2
         AND (
           status = 'confirmed'
           OR (status IN ('pending_stk', 'awaiting_payment') AND hold_expires_at > NOW())
         )
       LIMIT 1`,
      [booking.room_id, booking.id],
    );

    const canConfirm =
      conflictResult.rowCount === 0 &&
      (booking.status === "pending_stk" ||
        booking.status === "awaiting_payment" ||
        booking.status === "expired");

    await client.query(
      `UPDATE payments
       SET status = 'succeeded',
           result_code = 0,
           result_desc = $2,
           paid_amount_kes = $3,
           paid_phone = $4,
           mpesa_receipt = $5,
           transaction_date = $6,
           raw_callback = $7::jsonb,
           next_reconcile_at = NULL,
           updated_at = NOW()
       WHERE id = $1`,
      [
        payment.id,
        outcome.resultDesc,
        outcome.amount ?? payment.amount_kes,
        outcome.phoneNumber,
        outcome.mpesaReceiptNumber,
        outcome.transactionDate,
        JSON.stringify(outcome.rawPayload ?? {}),
      ],
    );

    if (canConfirm) {
      const confirmationCode =
        booking.confirmation_code ?? generateConfirmationCode(booking.room_number);
      await client.query(
        `UPDATE bookings
         SET status = 'confirmed',
             confirmation_code = $2,
             failure_reason = NULL,
             confirmed_at = NOW(),
             updated_at = NOW()
         WHERE id = $1`,
        [booking.id, confirmationCode],
      );
      await client.query(
        `UPDATE rooms SET available = FALSE WHERE id = $1`,
        [booking.room_id],
      );
      await logPaymentEvent(client, booking.id, payment.id, "BOOKING_CONFIRMED", {
        confirmationCode,
        receipt: outcome.mpesaReceiptNumber,
        source: outcome.source,
      });
      return { settled: true, status: "succeeded" };
    }

    // Late payment after hold expired & room taken by another student
    await client.query(
      `UPDATE bookings
       SET status = 'needs_review',
           failure_reason = $2,
           updated_at = NOW()
       WHERE id = $1`,
      [
        booking.id,
        "Payment was received after your 5-minute hold expired and the unit was assigned. Contact hostel care with your M-Pesa receipt.",
      ],
    );
    await logPaymentEvent(client, booking.id, payment.id, "LATE_PAYMENT_NEEDS_REVIEW", {
      receipt: outcome.mpesaReceiptNumber,
      source: outcome.source,
    });
    return { settled: true, status: "succeeded" };
  }

  // Non-zero ResultCode
  const classified = classifyDarajaResultCode(outcome.resultCode, outcome.resultDesc);

  if (classified.paymentStatus === "unknown") {
    await client.query(
      `UPDATE payments
       SET status = 'unknown',
           result_code = $2,
           result_desc = $3,
           raw_callback = $4::jsonb,
           next_reconcile_at = NOW() + INTERVAL '30 seconds',
           updated_at = NOW()
       WHERE id = $1`,
      [
        payment.id,
        outcome.resultCode,
        outcome.resultDesc,
        JSON.stringify(outcome.rawPayload ?? {}),
      ],
    );
    await logPaymentEvent(client, booking.id, payment.id, "PAYMENT_OUTCOME_UNKNOWN", {
      resultCode: outcome.resultCode,
      resultDesc: outcome.resultDesc,
      source: outcome.source,
    });
    return { settled: true, status: "unknown" };
  }

  await client.query(
    `UPDATE payments
     SET status = $2,
         result_code = $3,
         result_desc = $4,
         raw_callback = $5::jsonb,
         next_reconcile_at = NULL,
         updated_at = NOW()
     WHERE id = $1`,
    [
      payment.id,
      classified.paymentStatus,
      outcome.resultCode,
      outcome.resultDesc,
      JSON.stringify(outcome.rawPayload ?? {}),
    ],
  );

  if (booking.status === "pending_stk" || booking.status === "awaiting_payment") {
    await client.query(
      `UPDATE bookings
       SET status = $2,
           failure_reason = $3,
           updated_at = NOW()
       WHERE id = $1`,
      [booking.id, classified.bookingStatus, classified.userMessage],
    );
  }

  await logPaymentEvent(client, booking.id, payment.id, "PAYMENT_FAILED_OR_CANCELLED", {
    paymentStatus: classified.paymentStatus,
    resultCode: outcome.resultCode,
    resultDesc: outcome.resultDesc,
    source: outcome.source,
  });

  return { settled: true, status: classified.paymentStatus };
}

export async function processStkCallback(
  rawBody: unknown,
): Promise<{ accepted: boolean; reason?: string }> {
  const parsed: ParsedStkCallback | null = parseStkCallback(rawBody);
  if (!parsed) {
    return { accepted: false, reason: "Invalid stkCallback payload." };
  }

  return withTransaction(async (client) => {
    const payRes = await client.query<PaymentRow>(
      `SELECT id, booking_id, phone, amount_kes, checkout_request_id, status, reconcile_attempts
       FROM payments
       WHERE checkout_request_id = $1
       FOR UPDATE`,
      [parsed.checkoutRequestId],
    );

    if (payRes.rowCount === 0) {
      await logPaymentEvent(client, null, null, "ORPHAN_CALLBACK", {
        checkoutRequestId: parsed.checkoutRequestId,
        resultCode: parsed.resultCode,
      });
      return { accepted: true, reason: "Unknown CheckoutRequestID logged." };
    }

    const payment = payRes.rows[0];
    await logPaymentEvent(client, payment.booking_id, payment.id, "CALLBACK_RECEIVED", {
      resultCode: parsed.resultCode,
      resultDesc: parsed.resultDesc,
      receipt: parsed.mpesaReceiptNumber,
    });

    await settlePaymentOutcome(client, payment, {
      resultCode: parsed.resultCode,
      resultDesc: parsed.resultDesc,
      amount: parsed.amount,
      mpesaReceiptNumber: parsed.mpesaReceiptNumber,
      phoneNumber: parsed.phoneNumber,
      transactionDate: parsed.transactionDate,
      rawPayload: rawBody,
      source: "callback",
    });

    return { accepted: true };
  });
}

export async function reconcileSinglePayment(paymentId: number): Promise<void> {
  const paymentRow = await withTransaction(async (client) => {
    const res = await client.query<PaymentRow>(
      `SELECT id, booking_id, phone, amount_kes, checkout_request_id, status, reconcile_attempts
       FROM payments
       WHERE id = $1
         AND status IN ('stk_accepted', 'unknown', 'reconciling')
       FOR UPDATE SKIP LOCKED`,
      [paymentId],
    );
    if (res.rowCount === 0) return null;
    const row = res.rows[0];
    await client.query(
      `UPDATE payments
       SET status = 'reconciling',
           reconcile_attempts = reconcile_attempts + 1,
           updated_at = NOW()
       WHERE id = $1`,
      [row.id],
    );
    return row;
  });

  if (!paymentRow || !paymentRow.checkout_request_id) return;

  try {
    const queryRes = await stkPushQuery(paymentRow.checkout_request_id);
    const resultCode =
      queryRes.ResultCode !== undefined ? Number(queryRes.ResultCode) : NaN;

    await withTransaction(async (client) => {
      const freshRes = await client.query<PaymentRow>(
        `SELECT id, booking_id, phone, amount_kes, checkout_request_id, status, reconcile_attempts
         FROM payments
         WHERE id = $1
         FOR UPDATE`,
        [paymentRow.id],
      );
      if (freshRes.rowCount === 0) return;
      const fresh = freshRes.rows[0];

      await logPaymentEvent(client, fresh.booking_id, fresh.id, "RECONCILE_QUERIED", {
        responseCode: queryRes.ResponseCode,
        resultCode: queryRes.ResultCode,
        resultDesc: queryRes.ResultDesc,
      });

      if (Number.isInteger(resultCode)) {
        await settlePaymentOutcome(client, fresh, {
          resultCode,
          resultDesc: queryRes.ResultDesc ?? "",
          amount: resultCode === 0 ? fresh.amount_kes : null,
          mpesaReceiptNumber: null,
          phoneNumber: null,
          transactionDate: null,
          rawPayload: queryRes,
          source: "reconcile",
        });
      } else {
        const nextDelaySec = Math.min(180, 30 * Math.pow(2, fresh.reconcile_attempts));
        await client.query(
          `UPDATE payments
           SET status = 'unknown',
               next_reconcile_at = NOW() + ($2 || ' seconds')::interval,
               updated_at = NOW()
           WHERE id = $1`,
          [fresh.id, String(nextDelaySec)],
        );
      }
    });
  } catch (error: unknown) {
    // Daraja returns 500/404 with errorCode 500.001.1001 while transaction is still in progress
    await withTransaction(async (client) => {
      const nextDelaySec = Math.min(180, 30 * Math.pow(2, paymentRow.reconcile_attempts + 1));
      await client.query(
        `UPDATE payments
         SET status = 'unknown',
             next_reconcile_at = NOW() + ($2 || ' seconds')::interval,
             updated_at = NOW()
         WHERE id = $1 AND status = 'reconciling'`,
        [paymentRow.id, String(nextDelaySec)],
      );
      await logPaymentEvent(client, paymentRow.booking_id, paymentRow.id, "RECONCILE_ERROR", {
        message: error instanceof Error ? error.message : "Unknown error",
      });
    });
  }
}

export async function reconcileStalePaymentsAndHolds(): Promise<{
  reconciledCount: number;
  expiredCount: number;
}> {
  const staleRes = await getPool().query<{ id: number }>(
    `SELECT id
     FROM payments
     WHERE status IN ('stk_accepted', 'unknown')
       AND checkout_request_id IS NOT NULL
       AND reconcile_attempts < 5
       AND (next_reconcile_at IS NULL OR next_reconcile_at <= NOW())
     ORDER BY created_at ASC
     LIMIT 10`,
  );

  for (const row of staleRes.rows) {
    await reconcileSinglePayment(row.id);
  }

  // Expire holds that have passed hold_expires_at + 2 min grace and have no active reconciliation
  const expiredRes = await withTransaction(async (client) => {
    const res = await client.query<{ id: number }>(
      `UPDATE bookings b
       SET status = 'expired',
           failure_reason = COALESCE(b.failure_reason, 'The 5-minute room hold expired before payment confirmation was received.'),
           updated_at = NOW()
       WHERE b.status IN ('pending_stk', 'awaiting_payment')
         AND b.hold_expires_at <= NOW() - INTERVAL '2 minutes'
         AND NOT EXISTS (
           SELECT 1 FROM payments p
           WHERE p.booking_id = b.id
             AND p.status IN ('succeeded', 'reconciling')
         )
       RETURNING b.id`,
    );

    for (const row of res.rows) {
      await logPaymentEvent(client, row.id, null, "HOLD_EXPIRED", {});
    }

    return res.rowCount ?? 0;
  });

  return {
    reconciledCount: staleRes.rowCount ?? 0,
    expiredCount: expiredRes,
  };
}
