import { useEffect, useState } from "react";
import { getBookingStatus } from "../api";
import type { BookingConfirmation, BookingStatus } from "../types";

interface PaymentStatusProps {
  confirmation: BookingConfirmation;
  onClose: () => void;
  onTryAgain: () => void;
}

export default function PaymentStatus({
  confirmation,
  onClose,
  onTryAgain,
}: PaymentStatusProps) {
  const { bookingId, studentName, phone, selection } = confirmation;
  const { room, unit } = selection;
  const [status, setStatus] = useState<BookingStatus>("pending");
  const [pollError, setPollError] = useState("");
  const [timedOut, setTimedOut] = useState(false);

  useEffect(() => {
    let active = true;
    const startedAt = Date.now();
    let timer: ReturnType<typeof setTimeout>;

    const poll = async () => {
      try {
        const result = await getBookingStatus(bookingId);
        if (!active) return;
        setPollError("");
        setStatus(result.status);
        if (result.status !== "pending") return;
      } catch (error: unknown) {
        if (!active) return;
        setPollError(
          error instanceof Error ? error.message : "Could not check payment status.",
        );
      }

      if (!active) return;
      if (Date.now() - startedAt >= 60_000) {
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
  }, [bookingId]);

  const isPaid = status === "paid";
  const isFailed = status === "failed";

  return (
    <div className="modal-backdrop">
      <section
        className={`payment-panel ${isPaid ? "has-confirmation" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="payment-title"
      >
        <div className={`payment-symbol ${isPaid ? "symbol-success" : isFailed ? "symbol-failed" : "symbol-pending"}`}>
          {isPaid ? (
            <svg viewBox="0 0 40 40" fill="none" aria-hidden="true">
              <path d="m11 20 6 6 12-13" />
            </svg>
          ) : isFailed ? (
            <span aria-hidden="true">×</span>
          ) : (
            <span className="payment-spinner" aria-hidden="true" />
          )}
        </div>

        <span className="payment-overline">
          {isPaid ? "PAYMENT CONFIRMED" : isFailed ? "PAYMENT NOT COMPLETED" : "SECURE CHECKOUT"}
        </span>
        <h2 id="payment-title">
          {isPaid ? "Room booked!" : isFailed ? "Payment failed or cancelled" : "Check your phone"}
        </h2>
        <p className="payment-message">
          {isPaid
            ? "Your M-Pesa payment was received. Your room is ready for you."
            : isFailed
              ? "No payment was received for this booking. You can try again when you’re ready."
              : "Check your phone and enter your M-Pesa PIN to complete your booking."}
        </p>
        {isPaid && (
          <div className="confirmation-details" aria-label="Booking confirmation details">
            <div className="confirmation-code">
              <div>
                <span>HOUSE CODE</span>
                <strong>KSI-{unit.room_number}</strong>
              </div>
              <span className="confirmation-badge">Confirmed</span>
            </div>
            <dl className="confirmation-grid">
              <div><dt>Student</dt><dd>{studentName}</dd></div>
              <div><dt>Room type</dt><dd>{room.name}</dd></div>
              <div><dt>Room number</dt><dd>{unit.room_number}</dd></div>
              <div><dt>Monthly rate</dt><dd>KES {room.price.toLocaleString("en-KE")}</dd></div>
              <div><dt>M-Pesa number</dt><dd>{phone.slice(0, 4)} **** {phone.slice(-3)}</dd></div>
              <div><dt>Booking reference</dt><dd>HB-{bookingId}</dd></div>
            </dl>
            <div className="confirmation-amenities">
              <span>UNIT DETAILS</span>
              <p>{unit.features.join(" · ")}</p>
            </div>
            <p className="confirmation-note">
              Keep your house code and booking reference for check-in.
            </p>
          </div>
        )}
        {pollError && !isFailed && !isPaid && (
          <p className="payment-poll-error" role="status">{pollError} We’ll keep trying.</p>
        )}
        {timedOut && !isFailed && !isPaid && (
          <p className="payment-poll-error" role="status">
            We haven’t received a confirmation yet. Check your M-Pesa messages or try again.
          </p>
        )}
        {!isPaid && !isFailed && !timedOut && (
          <p className="payment-wait-note">This usually takes just a few seconds</p>
        )}
        <div className="payment-actions">
          {isFailed || timedOut ? (
            <>
              <button className="button button-primary" type="button" onClick={onTryAgain}>
                Try again
              </button>
              <button className="button button-secondary" type="button" onClick={onClose}>
                Close
              </button>
            </>
          ) : (
            <button
              className={`button ${isPaid ? "button-primary" : "button-secondary"}`}
              type="button"
              onClick={onClose}
              disabled={!isPaid}
            >
              {isPaid ? "Done" : "Waiting for payment…"}
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
