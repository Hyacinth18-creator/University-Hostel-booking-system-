import { useEffect, useState } from "react";
import type { Room, RoomImage, RoomUnit } from "../types";

const FALLBACK_IMAGES: Record<string, RoomImage[]> = {
  Single: [
    {
      src: "/images/room-maple-single.jpg",
      alt: "Illustrative preview of a private single student hostel room",
      credit: "Illustrative architectural preview",
      isIllustrative: true,
    },
    {
      src: "/images/kisii-campus-housing.jpg",
      alt: "Student residential flats near Kisii University Town Campus",
      credit: "Moshe Njema · CC BY-SA 2.0",
      source: "https://commons.wikimedia.org/wiki/File:Kisii_is_boom_town.jpg",
      isIllustrative: false,
    },
  ],
  Twin: [
    {
      src: "/images/hostel-room-gim.jpg",
      alt: "Illustrative twin-sharing student hostel room",
      credit: "Abhijitdyp · CC BY-SA 4.0",
      source: "https://commons.wikimedia.org/wiki/File:GIM_Student_Hostel_3_610x410.jpg",
      isIllustrative: true,
    },
    {
      src: "/images/kisii-campus-housing.jpg",
      alt: "Student residential flats near Kisii University Town Campus",
      credit: "Moshe Njema · CC BY-SA 2.0",
      source: "https://commons.wikimedia.org/wiki/File:Kisii_is_boom_town.jpg",
      isIllustrative: false,
    },
  ],
  Studio: [
    {
      src: "/images/room-maple-single.jpg",
      alt: "Illustrative preview of a private student studio room",
      credit: "Illustrative architectural preview",
      isIllustrative: true,
    },
    {
      src: "/images/hostel-room-nile.jpg",
      alt: "Illustrative student hostel interior",
      credit: "Chris Ikpemi · CC BY-SA 4.0",
      source: "https://commons.wikimedia.org/wiki/File:Nile.University_buildings_STUDENTS_ROOM.jpg",
      isIllustrative: true,
    },
  ],
};

interface RoomCardProps {
  room: Room;
  onBook: (room: Room, unit: RoomUnit) => void;
  onInspect: (room: Room, unit?: RoomUnit) => void;
}

export default function RoomCard({ room, onBook, onInspect }: RoomCardProps) {
  const photos =
    room.images && room.images.length > 0
      ? room.images
      : FALLBACK_IMAGES[room.room_type ?? "Single"] ?? FALLBACK_IMAGES.Single;

  const [activePhotoIndex, setActivePhotoIndex] = useState(0);
  const photo = photos[activePhotoIndex] ?? photos[0];

  const availableUnits = room.units.filter(
    (unit) => unit.available && unit.status !== "held",
  );
  const [selectedUnitId, setSelectedUnitId] = useState<number | null>(
    () => availableUnits[0]?.id ?? null,
  );

  // Sync selected unit if room inventory refreshes
  useEffect(() => {
    const current = room.units.find((u) => u.id === selectedUnitId);
    if (!current || !current.available || current.status === "held") {
      const nextOpen = room.units.find((u) => u.available && u.status !== "held");
      setSelectedUnitId(nextOpen?.id ?? null);
    }
  }, [room.units, selectedUnitId]);

  const selectedUnit = room.units.find((unit) => unit.id === selectedUnitId);
  const detailsUnit = selectedUnit ?? room.units[0];

  return (
    <article className="room-card">
      <div className="room-art">
        <img src={photo.src} alt={photo.alt} loading="lazy" />
        <span className="room-art-label">
          {photo.isIllustrative !== false ? "ILLUSTRATIVE PREVIEW" : "KISII AREA PHOTO"}
        </span>
        <span className="room-photo-location">
          {room.hostel?.area ?? "Kisii University"}
        </span>
        {photos.length > 1 && (
          <div className="room-gallery" role="group" aria-label={`${room.name} photos`}>
            {photos.map((roomPhoto, index) => (
              <button
                className={`room-gallery-thumb ${index === activePhotoIndex ? "is-active" : ""}`}
                key={`${roomPhoto.src}-${index}`}
                type="button"
                aria-label={`Show photo ${index + 1}: ${roomPhoto.alt}`}
                aria-pressed={index === activePhotoIndex}
                onClick={() => setActivePhotoIndex(index)}
              >
                <img src={roomPhoto.src} alt="" loading="lazy" />
              </button>
            ))}
          </div>
        )}
        {photo.source ? (
          <a
            className="photo-credit room-photo-credit"
            href={photo.source}
            target="_blank"
            rel="noreferrer"
          >
            Photo: {photo.credit}
          </a>
        ) : (
          <span className="photo-credit room-photo-credit">{photo.credit}</span>
        )}
      </div>

      <div className="room-card-content">
        {room.hostel && (
          <div className="room-hostel-meta">
            <span>{room.hostel.name}</span>
            <span>{room.hostel.distanceToCampus}</span>
          </div>
        )}

        <div className="room-card-heading">
          <h3>{room.name}</h3>
          <span
            className={`availability-badge ${availableUnits.length ? "is-available" : "is-booked"}`}
          >
            <span className="badge-dot" aria-hidden="true" />
            {availableUnits.length
              ? `${availableUnits.length} available`
              : "No open units"}
          </span>
        </div>

        <p className="room-description">{room.description}</p>

        <div className="unit-picker">
          <div className="unit-picker-heading">
            <h4>Choose your unit</h4>
            <div className="unit-legend" aria-label="Unit status legend">
              <span><i className="legend-available" />Open</span>
              <span><i className="legend-held" />Held</span>
              <span><i className="legend-occupied" />Occupied</span>
            </div>
          </div>
          <div className="unit-grid" role="group" aria-label={`${room.name} room numbers`}>
            {room.units.map((unit) => {
              const unitStatus =
                unit.status ?? (unit.available ? "available" : "occupied");
              const isOpen = unitStatus === "available";
              const isHeld = unitStatus === "held";
              const isSelected = isOpen && selectedUnit?.id === unit.id;

              return (
                <button
                  className={`unit-tile ${
                    isOpen ? "unit-open" : isHeld ? "unit-held" : "unit-occupied"
                  } ${isSelected ? "unit-selected" : ""}`}
                  key={unit.id}
                  type="button"
                  disabled={!isOpen}
                  aria-pressed={isSelected}
                  aria-label={`Room ${unit.room_number}, ${unitStatus}${isSelected ? ", selected" : ""}`}
                  onClick={() => setSelectedUnitId(unit.id)}
                >
                  <strong>{unit.room_number}</strong>
                  <span>
                    {isOpen ? "Available" : isHeld ? "5m Hold" : "Occupied"}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {detailsUnit && (
          <div className="unit-features">
            <span className="features-heading">
              Room {detailsUnit.room_number} includes
            </span>
            <ul>
              {detailsUnit.features.map((feature) => (
                <li key={feature}><span aria-hidden="true">✓</span>{feature}</li>
              ))}
            </ul>
          </div>
        )}

        <div className="room-card-bottom">
          <p className="room-price">
            <strong>KES {room.price.toLocaleString("en-KE")}</strong>
            <span>/ month · per unit</span>
          </p>
          <div className="room-card-actions">
            <button
              className="button button-ghost"
              type="button"
              onClick={() => onInspect(room, selectedUnit)}
            >
              Details
            </button>
            <button
              className="button button-book"
              type="button"
              disabled={!selectedUnit?.available || selectedUnit.status === "held"}
              onClick={() => {
                if (selectedUnit?.available && selectedUnit.status !== "held") {
                  onBook(room, selectedUnit);
                }
              }}
            >
              {selectedUnit?.available && selectedUnit.status !== "held"
                ? `Book ${selectedUnit.room_number}`
                : "Unavailable"}
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
