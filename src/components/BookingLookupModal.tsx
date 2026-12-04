import { useEffect, useRef, useState, type FormEvent } from "react";
import { lookupBooking } from "../api";
import type { BookingStatusResponse } from "../types";

interface BookingLookupModalProps {
  onClose: () => void;
}

export default function BookingLookupModal({ onClose }: BookingLookupModalProps) {
  const [bookingRef, setBookingRef] = useState("");
  const [phone, setPhone] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [found, setFound] = useState<BookingStatusResponse | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    if (!bookingRef.trim() || phone.trim().length < 4) {
      setError("Enter your booking reference (e.g. KSI-A1B2C3) and phone or last 4 digits.");
      return;
    }

    setIsLoading(true);
    try {
      const res = await lookupBooking(bookingRef.trim(), phone.trim());
      setFound(res.booking);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not find booking.");
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="booking-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="lookup-title"
      >
        <button
          className="modal-close"
          type="button"
          onClick={onClose}
          aria-label="Close booking lookup"
        >
          ×
        </button>
        <div className="modal-kicker">BOOKING RECOVERY</div>
        <h2 id="lookup-title">Track your booking</h2>
        <p className="modal-intro">
          Closed your browser during M-Pesa checkout? Enter your booking reference and phone number (or last 4 digits) to check your status.
        </p>

        <form className="booking-form" style={{ marginTop: 18 }} onSubmit={handleSubmit}>
          <label className="form-field" htmlFor="lookup-ref">
            <span>Booking reference</span>
            <input
              ref={inputRef}
              id="lookup-ref"
              type="text"
              placeholder="e.g. KSI-A1B2C3"
              value={bookingRef}
              onChange={(e) => setBookingRef(e.target.value)}
              required
            />
          </label>
          <label className="form-field" htmlFor="lookup-phone">
            <span>M-Pesa phone (or last 4 digits)</span>
            <input
              id="lookup-phone"
              type="text"
              placeholder="e.g. 5678 or 0712345678"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              required
            />
          </label>
          {error && <p className="form-request-error" role="alert">{error}</p>}
          <button className="button button-primary submit-booking" type="submit" disabled={isLoading}>
            {isLoading ? "Checking…" : "Check booking status"}
          </button>
        </form>

        {found && (
          <div className="confirmation-details" style={{ marginTop: 18 }}>
            <div className="confirmation-code">
              <div>
                <span>STATUS</span>
                <strong style={{ fontSize: 18 }}>{found.status.toUpperCase()}</strong>
              </div>
              {found.confirmation_code && (
                <span className="confirmation-badge">{found.confirmation_code}</span>
              )}
            </div>
            <dl className="confirmation-grid">
              <div><dt>Reference</dt><dd>{found.booking_ref}</dd></div>
              <div><dt>Student</dt><dd>{found.student_name ?? "—"}</dd></div>
              <div><dt>Unit</dt><dd>{found.room ? `${found.room.name} · ${found.room.room_number}` : "—"}</dd></div>
              <div><dt>M-Pesa Receipt</dt><dd>{found.mpesa_receipt ?? "Pending"}</dd></div>
            </dl>
            {found.failure_reason && (
              <p className="confirmation-note">{found.failure_reason}</p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
