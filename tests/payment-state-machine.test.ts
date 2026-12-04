import { describe, expect, it } from "vitest";
import type { PoolClient } from "pg";
import { settlePaymentOutcome } from "../lib/domain/payment.js";

interface MockQueryCall {
  sql: string;
  params: unknown[];
}

function createMockClient(options: {
  bookingStatus: string;
  hasRoomConflict?: boolean;
}) {
  const calls: MockQueryCall[] = [];

  const client = {
    query: async (sql: string, params: unknown[] = []) => {
      calls.push({ sql, params });
      if (sql.includes("FROM bookings b") && sql.includes("FOR UPDATE OF b")) {
        return {
          rowCount: 1,
          rows: [
            {
              id: 10,
              room_id: 2,
              status: options.bookingStatus,
              confirmation_code: null,
              room_number: "A102",
            },
          ],
        };
      }
      if (sql.includes("FROM bookings") && sql.includes("AND id <> $2")) {
        return {
          rowCount: options.hasRoomConflict ? 1 : 0,
          rows: options.hasRoomConflict ? [{ id: 99 }] : [],
        };
      }
      return { rowCount: 1, rows: [] };
    },
  } as unknown as PoolClient;

  return { client, calls };
}

const basePayment = {
  id: 5,
  booking_id: 10,
  phone: "254712345678",
  amount_kes: 1000,
  checkout_request_id: "ws_CO_123",
  status: "stk_accepted",
  reconcile_attempts: 0,
};

describe("Payment settlement state machine", () => {
  it("confirms booking and issues confirmation code on valid ResultCode 0", async () => {
    const { client, calls } = createMockClient({ bookingStatus: "awaiting_payment" });
    const res = await settlePaymentOutcome(client, basePayment, {
      resultCode: 0,
      resultDesc: "Success",
      amount: 1000,
      mpesaReceiptNumber: "MPE123",
      phoneNumber: "254712345678",
      transactionDate: "20260615130512",
      rawPayload: {},
      source: "callback",
    });

    expect(res).toEqual({ settled: true, status: "succeeded" });
    const confirmSql = calls.find((c) => c.sql.includes("SET status = 'confirmed'"));
    expect(confirmSql).toBeDefined();
    expect(String(confirmSql?.params[1])).toMatch(/^KSU-A102-/);
    expect(calls.some((c) => c.params.includes("BOOKING_CONFIRMED"))).toBe(true);
  });

  it("ignores duplicate callbacks idempotently when payment is already terminal", async () => {
    const { client, calls } = createMockClient({ bookingStatus: "confirmed" });
    const res = await settlePaymentOutcome(
      client,
      { ...basePayment, status: "succeeded" },
      {
        resultCode: 0,
        resultDesc: "Success",
        amount: 1000,
        mpesaReceiptNumber: "MPE123",
        phoneNumber: "254712345678",
        transactionDate: "20260615130512",
        rawPayload: {},
        source: "callback",
      },
    );

    expect(res).toEqual({ settled: false, status: "succeeded" });
    expect(calls.some((c) => c.params.includes("CALLBACK_DUPLICATE"))).toBe(true);
  });

  it("flags amount mismatch as needs_review instead of confirming", async () => {
    const { client, calls } = createMockClient({ bookingStatus: "awaiting_payment" });
    const res = await settlePaymentOutcome(client, basePayment, {
      resultCode: 0,
      resultDesc: "Success",
      amount: 500,
      mpesaReceiptNumber: "MPE999",
      phoneNumber: "254712345678",
      transactionDate: "20260615130512",
      rawPayload: {},
      source: "callback",
    });

    expect(res).toEqual({ settled: true, status: "mismatch" });
    expect(calls.some((c) => c.sql.includes("SET status = 'needs_review'"))).toBe(true);
    expect(calls.some((c) => c.params.includes("AMOUNT_MISMATCH"))).toBe(true);
  });

  it("marks booking needs_review if payment succeeds after hold expired and unit was taken", async () => {
    const { client, calls } = createMockClient({
      bookingStatus: "expired",
      hasRoomConflict: true,
    });
    const res = await settlePaymentOutcome(client, basePayment, {
      resultCode: 0,
      resultDesc: "Success",
      amount: 1000,
      mpesaReceiptNumber: "MPE777",
      phoneNumber: "254712345678",
      transactionDate: "20260615130512",
      rawPayload: {},
      source: "callback",
    });

    expect(res).toEqual({ settled: true, status: "succeeded" });
    expect(calls.some((c) => c.sql.includes("SET status = 'needs_review'"))).toBe(true);
    expect(calls.some((c) => c.params.includes("LATE_PAYMENT_NEEDS_REVIEW"))).toBe(true);
  });

  it("cancels booking and releases hold on ResultCode 1032", async () => {
    const { client, calls } = createMockClient({ bookingStatus: "awaiting_payment" });
    const res = await settlePaymentOutcome(client, basePayment, {
      resultCode: 1032,
      resultDesc: "Request cancelled by user",
      amount: null,
      mpesaReceiptNumber: null,
      phoneNumber: null,
      transactionDate: null,
      rawPayload: {},
      source: "callback",
    });

    expect(res).toEqual({ settled: true, status: "cancelled" });
    expect(calls.some((c) => c.params.includes("cancelled"))).toBe(true);
  });

  it("keeps booking awaiting_payment and schedules reconcile on ResultCode 1037 timeout", async () => {
    const { client, calls } = createMockClient({ bookingStatus: "awaiting_payment" });
    const res = await settlePaymentOutcome(client, basePayment, {
      resultCode: 1037,
      resultDesc: "DS timeout user cannot be reached",
      amount: null,
      mpesaReceiptNumber: null,
      phoneNumber: null,
      transactionDate: null,
      rawPayload: {},
      source: "callback",
    });

    expect(res).toEqual({ settled: true, status: "unknown" });
    expect(calls.some((c) => c.sql.includes("SET status = 'unknown'"))).toBe(true);
    expect(calls.some((c) => c.params.includes("PAYMENT_OUTCOME_UNKNOWN"))).toBe(true);
  });
});
