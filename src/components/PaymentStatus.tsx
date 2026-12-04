import { useCallback, useEffect, useRef, useState } from "react";
import { getBookingStatus } from "../api";
import type {
  BookingConfirmation,
  BookingStatus,
  BookingStatusResponse,
} from "../types";

interface PaymentStatusProps {
  confirmation: BookingConfirmation;
  onClose: () => void;
  onTryAgain: () => void;
  onSettled: () => void;
}

function formatCountdown(msRemaining: number): string {
  const totalSec = Math.max(0, Math.floor(msRemaining / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

export default function PaymentStatus({
  confirmation,
  onClose,
  onTryAgain,
  onSettled,
}: PaymentStatusProps) {
  const { bookingRef, statusToken, expiresAt, studentName, phone, selection } =
    confirmation;
  const { room, unit } = selection;

  const [detail, setDetail] = useState<BookingStatusResponse | null>(null);
  const [status, setStatus] = useState<BookingStatus>("awaiting_payment");
  const [pollError, setPollError] = useState("");
  const [timedOut, setTimedOut] = useState(false);
  const [isCheckingNow, setIsCheckingNow] = useState(false);
  const [remainingMs, setRemainingMs] = useState(() =>
    Math.max(0, new Date(expiresAt).getTime() - Date.now()),
  );

  const panelRef = useRef<HTMLElement>(null);
  const settledNotified = useRef(false);

  const isTerminal =
    status === "confirmed" ||
    status === "failed" ||
    status === "cancelled" ||
    status === "expired" ||
    status === "needs_review";

  useEffect(() => {
    const prevFocus = document.activeElement;
    panelRef.current?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && (isTerminal || timedOut)) {
        onClose();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      if (prevFocus instanceof HTMLElement) prevFocus.focus();
    };
  }, [isTerminal, timedOut, onClose]);

  useEffect(() => {
    if (isTerminal) return;
    const interval = setInterval(() => {
      setRemainingMs(Math.max(0, new Date(expiresAt).getTime() - Date.now()));
    }, 1000);
    return () => clearInterval(interval);
  }, [expiresAt, isTerminal]);

  const checkOnce = useCallback(async () => {
    const result = await getBookingStatus(bookingRef, statusToken);
    setDetail(result);
    setStatus(result.status);
    setPollError("");
    if (result.status !== "pending_stk" && result.status !== "awaiting_payment") {
      if (!settledNotified.current) {
        settledNotified.current = true;
        onSettled();
      }
    }
    return result;
  }, [bookingRef, statusToken, onSettled]);

  useEffect(() => {
    let active = true;
    const startedAt = Date.now();
    let timer: ReturnType<typeof setTimeout>;

    const poll = async () => {
      try {
        const result = await checkOnce();
        if (!active) return;
        if (result.status !== "pending_stk" && result.status !== "awaiting_payment") {
          return;
        }
      } catch (error: unknown) {
        if (!active) return;
        setPollError(
          error instanceof Error ? error.message : "Could not check payment status.",
        );
      }

      if (!active) return;
      if (Date.now() - startedAt >= 90_000) {
        setTimedOut(true);
        return;
      }
      timer = setTimeout(poll, 3_000);
    };

    void poll();
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [checkOnce]);

  async function handleManualCheck() {
    setIsCheckingNow(true);
    try {
      await checkOnce();
    } catch (error: unknown) {
      setPollError(
        error instanceof Error ? error.message : "Could not reach server.",
      );
    } finally {
      setIsCheckingNow(false);
    }
  }

  const isConfirmed = status === "confirmed";
  const isNeedsReview = status === "needs_review";
  const isNegative =
    status === "failed" || status === "cancelled" || status === "expired";

  return (
    <div className="modal-backdrop">
      <section
        ref={panelRef}
        tabIndex={-1}
        className={`payment-panel ${isConfirmed ? "has-confirmation" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="payment-title"
      >
        <div
          className={`payment-symbol ${
            isConfirmed
              ? "symbol-success"
              : isNeedsReview
                ? "symbol-review"
                : isNegative
                  ? "symbol-failed"
                  : "symbol-pending"
          }`}
        >
          {isConfirmed ? (
            <svg viewBox="0 0 40 40" fill="none" aria-hidden="true">
              <path d="m11 20 6 6 12-13" />
            </svg>
          ) : isNeedsReview ? (
            <span aria-hidden="true">!</span>
          ) : isNegative ? (
            <span aria-hidden="true">×</span>
          ) : (
            <span className="payment-spinner" aria-hidden="true" />
          )}
        </div>

        <span className="payment-overline">
          {isConfirmed
            ? "PAYMENT CONFIRMED"
            : isNeedsReview
              ? "PAYMENT RECEIVED · NEEDS REVIEW"
              : status === "cancelled"
                ? "PROMPT CANCELLED"
                : status === "expired"
                  ? "HOLD EXPIRED"
                  : isNegative
                    ? "PAYMENT NOT COMPLETED"
                    : `REFERENCE ${bookingRef}`}
        </span>

        <h2 id="payment-title">
          {isConfirmed
            ? "Room booked!"
            : isNeedsReview
              ? "Payment received — awaiting unit check"
              : status === "cancelled"
                ? "M-Pesa prompt cancelled"
                : status === "expired"
                  ? "Room hold expired"
                  : isNegative
                    ? "Payment failed"
                    : "Check your phone"}
        </h2>

        <p className="payment-message">
          {isConfirmed
            ? "Your M-Pesa payment was verified by Safaricom. Your room unit is now reserved."
            : isNeedsReview
              ? (detail?.failure_reason ??
                "Your payment succeeded, but the room hold had elapsed. Please contact hostel administration with your booking reference and M-Pesa receipt.")
              : isNegative
                ? (detail?.failure_reason ??
                  "No payment was completed for this booking. The unit hold has been released.")
                : "Enter your M-Pesa PIN on the prompt sent to your phone. Do not close this tab—or save your reference to track it later."}
        </p>

        {!isTerminal && (
          <div className="hold-countdown" aria-live="polite">
            <span>Unit {unit.room_number} hold:</span>
            <strong>{formatCountdown(remainingMs)}</strong>
          </div>
        )}

        {(isConfirmed || isNeedsReview) && (
          <div className="confirmation-details" aria-label="Booking confirmation details">
            {isConfirmed && detail?.confirmation_code && (
              <div className="confirmation-code">
                <div>
                  <span>CHECK-IN CODE</span>
                  <strong>{detail.confirmation_code}</strong>
                </div>
                <span className="confirmation-badge">Confirmed</span>
              </div>
            )}
            <dl className="confirmation-grid">
              <div><dt>Student</dt><dd>{detail?.student_name ?? studentName}</dd></div>
              <div><dt>Booking Ref</dt><dd>{bookingRef}</dd></div>
              <div><dt>Room</dt><dd>{room.name} · {unit.room_number}</dd></div>
              <div><dt>Amount Paid</dt><dd>KES {(detail?.amount_kes ?? room.price).toLocaleString("en-KE")}</dd></div>
              <div><dt>M-Pesa Receipt</dt><dd>{detail?.mpesa_receipt ?? "Verified"}</dd></div>
              <div><dt>M-Pesa Number</dt><dd>{detail?.phone_masked ?? `${phone.slice(0, 4)} **** ${phone.slice(-3)}`}</dd></div>
            </dl>
            <div className="confirmation-amenities">
              <span>UNIT FEATURES</span>
              <p>{unit.features.join(" · ")}</p>
            </div>
            <p className="confirmation-note">
              Present your check-in code and booking reference ({bookingRef}) at the hostel office.
            </p>
          </div>
        )}

        {pollError && !isTerminal && (
          <p className="payment-poll-error" role="status">
            {pollError} We’ll keep checking.
          </p>
        )}

        {timedOut && !isTerminal && (
          <p className="payment-poll-error" role="status">
            Still waiting for Safaricom’s confirmation for <strong>{bookingRef}</strong>. If you already entered your PIN, do not pay twice—click “Check status now” or use “Track booking” later.
          </p>
        )}

        <div className="payment-actions">
          {!isTerminal && (
            <button
              className="button button-secondary"
              type="button"
              onClick={() => void handleManualCheck()}
              disabled={isCheckingNow}
            >
              {isCheckingNow ? "Checking…" : "Check status now"}
            </button>
          )}
          {isNegative && (
            <button className="button button-primary" type="button" onClick={onTryAgain}>
              Try booking again
            </button>
          )}
          {(isTerminal || timedOut) && (
            <button
              className={`button ${isConfirmed ? "button-primary" : "button-secondary"}`}
              type="button"
              onClick={onClose}
            >
              {isConfirmed ? "Done" : "Close"}
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
