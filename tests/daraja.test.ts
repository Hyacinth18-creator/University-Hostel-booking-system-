import { afterEach, describe, expect, it, vi } from "vitest";
import {
  buildCallbackUrl,
  classifyDarajaResultCode,
  clearDarajaTokenCache,
  getNairobiTimestamp,
  getToken,
  parseStkCallback,
} from "../lib/daraja.js";

describe("Daraja helpers", () => {
  afterEach(() => {
    clearDarajaTokenCache();
    vi.restoreAllMocks();
    delete process.env.CALLBACK_URL;
    delete process.env.CALLBACK_SECRET;
    delete process.env.CONSUMER_KEY;
    delete process.env.CONSUMER_SECRET;
  });

  it("formats Nairobi timestamp as YYYYMMDDHHmmss", () => {
    const ts = getNairobiTimestamp(new Date("2026-06-15T10:05:09Z"));
    expect(ts).toBe("20260615130509");
  });

  it("appends CALLBACK_SECRET token query param to CALLBACK_URL", () => {
    process.env.CALLBACK_URL = "https://example.vercel.app/api/callback";
    process.env.CALLBACK_SECRET = "sec123";
    expect(buildCallbackUrl()).toBe(
      "https://example.vercel.app/api/callback?token=sec123",
    );
  });

  it("parses valid successful stkCallback payload", () => {
    const parsed = parseStkCallback({
      Body: {
        stkCallback: {
          MerchantRequestID: "MR-1",
          CheckoutRequestID: "CR-1",
          ResultCode: 0,
          ResultDesc: "The service request is processed successfully.",
          CallbackMetadata: {
            Item: [
              { Name: "Amount", Value: 1500 },
              { Name: "MpesaReceiptNumber", Value: "QWE123ABC" },
              { Name: "TransactionDate", Value: 20260615130512 },
              { Name: "PhoneNumber", Value: 254712345678 },
            ],
          },
        },
      },
    });

    expect(parsed).toEqual({
      merchantRequestId: "MR-1",
      checkoutRequestId: "CR-1",
      resultCode: 0,
      resultDesc: "The service request is processed successfully.",
      amount: 1500,
      mpesaReceiptNumber: "QWE123ABC",
      phoneNumber: "254712345678",
      transactionDate: "20260615130512",
    });
  });

  it("rejects malformed stkCallback payloads", () => {
    expect(parseStkCallback(null)).toBeNull();
    expect(parseStkCallback({ Body: {} })).toBeNull();
    expect(parseStkCallback({ Body: { stkCallback: { ResultCode: 0 } } })).toBeNull();
  });

  it("classifies Daraja result codes accurately", () => {
    expect(classifyDarajaResultCode(0).bookingStatus).toBe("confirmed");
    expect(classifyDarajaResultCode(1032).bookingStatus).toBe("cancelled");
    expect(classifyDarajaResultCode(1).bookingStatus).toBe("failed");
    expect(classifyDarajaResultCode(2001).bookingStatus).toBe("failed");
    expect(classifyDarajaResultCode(1037).paymentStatus).toBe("unknown");
    expect(classifyDarajaResultCode(1037).bookingStatus).toBe("awaiting_payment");
  });

  it("caches OAuth token across calls", async () => {
    process.env.CONSUMER_KEY = "ck";
    process.env.CONSUMER_SECRET = "cs";
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ access_token: "tok-1", expires_in: "3599" }),
    });
    vi.stubGlobal("fetch", fetchMock);

    const t1 = await getToken();
    const t2 = await getToken();
    expect(t1).toBe("tok-1");
    expect(t2).toBe("tok-1");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
