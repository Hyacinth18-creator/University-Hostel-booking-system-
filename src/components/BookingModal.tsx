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

const PHONE_PATTERN = /^254[17]\d{8}$/;

export default function BookingModal({
  room,
  unit,
  onClose,
  onBooked,
}: BookingModalProps) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [errors, setErrors] = useState<{ name?: string; phone?: string }>({});
  const [requestError, setRequestError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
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

  function validate(): boolean {
    const nextErrors: { name?: string; phone?: string } = {};
    if (name.trim().length < 2) {
      nextErrors.name = "Enter your full name.";
    }
    if (!PHONE_PATTERN.test(phone.trim())) {
      nextErrors.phone = "Use a Kenyan number, e.g. 254712345678.";
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setRequestError("");
    if (!validate()) return;

    const data: BookingData = {
      name: name.trim(),
      phone: phone.trim(),
      room_id: unit.id,
    };
    setIsSubmitting(true);
    try {
      const booking = await bookRoom(data);
      onBooked({
        bookingId: booking.booking_id,
        studentName: data.name,
        phone: data.phone,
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
          <span className="modal-kicker-icon" aria-hidden="true">⌂</span>
          YOUR NEXT HOME
        </div>
        <h2 id="booking-title">Book your room</h2>
        <p id="booking-description" className="modal-intro">
          Enter your details and we’ll send a secure M-Pesa payment prompt to your phone.
        </p>
        <div className="booking-room-summary">
          <div>
            <span className="summary-label">SELECTED ROOM</span>
            <strong>{room.name} · {unit.room_number}</strong>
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

          <label className="form-field" htmlFor="student-phone">
            <span>M-Pesa phone number</span>
            <input
              className={`phone-input ${errors.phone ? "has-error" : ""}`}
              id="student-phone"
              type="tel"
              inputMode="numeric"
              autoComplete="tel"
              placeholder="2547XXXXXXXX"
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              onKeyDown={handleInputKeyDown}
              aria-label="Phone number in international format beginning with 254"
              aria-invalid={Boolean(errors.phone)}
              aria-describedby={errors.phone ? "phone-error" : "phone-hint"}
              required
            />
            {errors.phone ? (
              <span className="field-error" id="phone-error">{errors.phone}</span>
            ) : (
              <span className="field-hint" id="phone-hint">Include the country code, e.g. 254712345678.</span>
            )}
          </label>

          {requestError && (
            <p className="form-request-error" role="alert">{requestError}</p>
          )}
          <button className="button button-primary submit-booking" type="submit" disabled={isSubmitting}>
            {isSubmitting ? (
              <>
                <span className="small-spinner" aria-hidden="true" />
                Connecting…
              </>
            ) : (
              <>
                Book &amp; Pay with M-Pesa
                <span aria-hidden="true">→</span>
              </>
            )}
          </button>
          <p className="secure-note">
            <span aria-hidden="true">◈</span> Secure payment powered by M-Pesa
          </p>
        </form>
      </div>
    </div>
  );
}
