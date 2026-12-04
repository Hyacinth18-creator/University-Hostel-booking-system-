import { useEffect, useRef } from "react";
import type { Room, RoomUnit } from "../types";

interface RoomDetailModalProps {
  room: Room;
  initialUnit?: RoomUnit;
  onClose: () => void;
  onBook: (room: Room, unit: RoomUnit) => void;
}

export default function RoomDetailModal({
  room,
  initialUnit,
  onClose,
  onBook,
}: RoomDetailModalProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const openUnit =
    (initialUnit?.available && initialUnit.status !== "held" ? initialUnit : null) ??
    room.units.find((u) => u.available && u.status !== "held") ??
    null;
  const heroPhoto = room.images?.[0];

  useEffect(() => {
    const prev = document.activeElement;
    dialogRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      if (prev instanceof HTMLElement) prev.focus();
    };
  }, [onClose]);

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="detail-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="detail-title"
      >
        <button
          className="modal-close"
          type="button"
          onClick={onClose}
          aria-label="Close room details"
        >
          ×
        </button>

        <div className="modal-kicker">
          {room.hostel ? `${room.hostel.name} · ${room.hostel.area}` : "KISII UNIVERSITY HOSTEL"}
        </div>
        <h2 id="detail-title">{room.name}</h2>

        {heroPhoto && (
          <img
            className="detail-hero-img"
            src={heroPhoto.src}
            alt={heroPhoto.alt}
          />
        )}

        <div className="detail-meta-row">
          <span className="detail-pill">
            KES {room.price.toLocaleString("en-KE")} / month
          </span>
          {room.capacity && (
            <span className="detail-pill">
              Capacity: {room.capacity} {room.capacity === 1 ? "student" : "students"}
            </span>
          )}
          {room.hostel?.distanceToCampus && (
            <span className="detail-pill">{room.hostel.distanceToCampus}</span>
          )}
        </div>

        <p className="modal-intro">{room.description}</p>

        <div className="unit-features" style={{ marginTop: 16 }}>
          <span className="features-heading">Standard unit inclusions</span>
          <ul>
            {(openUnit ?? room.units[0])?.features.map((f) => (
              <li key={f}><span aria-hidden="true">✓</span>{f}</li>
            ))}
          </ul>
        </div>

        <div className="payment-actions" style={{ justifyContent: "flex-end", marginTop: 24 }}>
          <button className="button button-secondary" type="button" onClick={onClose}>
            Close
          </button>
          <button
            className="button button-primary"
            type="button"
            disabled={!openUnit}
            onClick={() => {
              if (openUnit) onBook(room, openUnit);
            }}
          >
            {openUnit ? `Reserve Unit ${openUnit.room_number} →` : "No units available"}
          </button>
        </div>
      </div>
    </div>
  );
}
