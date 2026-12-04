import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import type {
  BookingConfirmation,
  BookingData,
  Room,
  RoomUnit,
} from "../types";
import { bookRoom } from "../api";

interface BookingModalProps {
  room: Room;
  unit: RoomUnit;
  onClose: () => void;
  onBooked: (confirmation: BookingConfirmation) => void;
}

function normalizePhoneClient(raw: string): string | null {
  const stripped = raw.trim().replace(/[\s\-()]/g, "");
  let candidate = stripped.startsWith("+") ? stripped.slice(1) : stripped;
  if (/^0[17]\d{8}$/.test(candidate)) candidate = `254${candidate.slice(1)}`;
  else if (/^[17]\d{8}$/.test(candidate)) candidate = `254${candidate}`;
  return /^254[17]\d{8}$/.test(candidate) ? candidate : null;
}

export default function BookingModal({
  room,
  unit,
  onClose,
  onBooked,
}: BookingModalProps) {
  const [name, setName] = useState("");
  const [regNo, setRegNo] = useState("");
  const [phone, setPhone] = useState("");
  const [errors, setErrors] = useState<{ name?: string; phone?: string }>({});
  const [requestError, setRequestError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [idempotencyKey] = useState(() =>
    typeof crypto !== "undefined" && crypto.randomUUID
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}`,
  );

  const nameInput = useRef<HTMLInputElement>(null);
  const dialog = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const previousFocus = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    nameInput.current?.focus();

    const handleKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape" && !isSubmitting) {
        onClose();
        return;
      }
      if (event.key !== "Tab" || !dialog.current) return;

      const focusable = dialog.current.querySelectorAll<HTMLElement>(
        'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      );
      const first = focusable.item(0);
      const last = focusable.item(focusable.length - 1);
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
      if (previousFocus instanceof HTMLElement) previousFocus.focus();
    };
  }, [isSubmitting, onClose]);

  function validate(): string | null {
    const nextErrors: { name?: string; phone?: string } = {};
    if (name.trim().length < 2) {
      nextErrors.name = "Enter your full name (at least 2 characters).";
    }
    const normalized = normalizePhoneClient(phone);
    if (!normalized) {
      nextErrors.phone = "Enter a valid Kenyan mobile number (e.g. 0712345678 or 254712345678).";
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0 ? normalized : null;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setRequestError("");
    const normalizedPhone = validate();
    if (!normalizedPhone) return;

    const data: BookingData = {
      name: name.trim(),
      phone: normalizedPhone,
      room_id: unit.id,
      reg_no: regNo.trim() || undefined,
      idempotency_key: idempotencyKey,
    };

    setIsSubmitting(true);
    try {
      const booking = await bookRoom(data);
      onBooked({
        bookingId: booking.booking_id,
        bookingRef: booking.booking_ref,
        statusToken: booking.status_token,
        expiresAt: booking.expires_at,
        studentName: data.name,
        phone: normalizedPhone,
        selection: { room, unit },
      });
    } catch (error: unknown) {
      setRequestError(
        error instanceof Error ? error.message : "Could not start your booking.",
      );
      setIsSubmitting(false);
    }
  }

  function handleInputKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter") event.stopPropagation();
  }

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !isSubmitting) onClose();
      }}
    >
      <div
        className="booking-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="booking-title"
        aria-describedby="booking-description"
        ref={dialog}
      >
        <button
          className="modal-close"
          type="button"
          onClick={onClose}
          disabled={isSubmitting}
          aria-label="Close booking dialog"
        >
          ×
        </button>
        <div className="modal-kicker">
          <span aria-hidden="true">⌂</span>
          5-MINUTE ROOM HOLD
        </div>
        <h2 id="booking-title">Reserve unit {unit.room_number}</h2>
        <p id="booking-description" className="modal-intro">
          We’ll hold this room for 5 minutes and send an M-Pesa STK Push prompt to your phone.
        </p>

        <div className="booking-room-summary">
          <div>
            <span className="summary-label">
              {room.hostel ? room.hostel.name.toUpperCase() : "SELECTED UNIT"}
            </span>
            <strong>{room.name} · Unit {unit.room_number}</strong>
          </div>
          <strong className="summary-price">
            KES {room.price.toLocaleString("en-KE")}
          </strong>
        </div>

        <ul className="booking-unit-features" aria-label={`Features of room ${unit.room_number}`}>
          {unit.features.map((feature) => (
            <li key={feature}><span aria-hidden="true">✓</span>{feature}</li>
          ))}
        </ul>

        <form className="booking-form" onSubmit={handleSubmit} noValidate>
          <label className="form-field" htmlFor="student-name">
            <span>Full name</span>
            <input
              ref={nameInput}
              id="student-name"
              type="text"
              autoComplete="name"
              placeholder="e.g. Amina Wanjiku"
              value={name}
              onChange={(event) => setName(event.target.value)}
              onKeyDown={handleInputKeyDown}
              aria-invalid={Boolean(errors.name)}
              aria-describedby={errors.name ? "name-error" : undefined}
              required
            />
            {errors.name && <span className="field-error" id="name-error">{errors.name}</span>}
          </label>

          <label className="form-field" htmlFor="student-reg">
            <span>Kisii University Reg. No. (optional)</span>
            <input
              id="student-reg"
              type="text"
              placeholder="e.g. IN14/00123/23"
              value={regNo}
              onChange={(event) => setRegNo(event.target.value)}
              onKeyDown={handleInputKeyDown}
            />
          </label>

          <label className="form-field" htmlFor="student-phone">
            <span>M-Pesa phone number</span>
            <input
              id="student-phone"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder="0712 345 678 or 254712345678"
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              onKeyDown={handleInputKeyDown}
              aria-invalid={Boolean(errors.phone)}
              aria-describedby={errors.phone ? "phone-error" : "phone-hint"}
              required
            />
            {errors.phone ? (
              <span className="field-error" id="phone-error">{errors.phone}</span>
            ) : (
              <span className="field-hint" id="phone-hint">
                Safaricom or Airtel Money number (07XX, 01XX, or 2547XX).
              </span>
            )}
          </label>

          {requestError && (
            <p className="form-request-error" role="alert">{requestError}</p>
          )}

          <button className="button button-primary submit-booking" type="submit" disabled={isSubmitting}>
            {isSubmitting ? (
              <>
                <span className="small-spinner" aria-hidden="true" />
                Sending M-Pesa prompt…
              </>
            ) : (
              <>
                Pay KES {room.price.toLocaleString("en-KE")} with M-Pesa →
              </>
            )}
          </button>
          <p className="secure-note">
            <span aria-hidden="true">◈</span> Confirmed only after Safaricom M-Pesa verification
          </p>
        </form>
      </div>
    </div>
  );
}
