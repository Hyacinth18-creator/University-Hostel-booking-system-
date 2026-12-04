import { useState } from "react";
import type { Room, RoomUnit } from "../types";

const ROOM_PHOTOS = [
  {
    src: "/images/hostel-room-gim.jpg",
    alt: "Illustrative twin-sharing student hostel room at GIM",
    credit: "Abhijitdyp · CC BY-SA 4.0",
    source: "https://commons.wikimedia.org/wiki/File:GIM_Student_Hostel_3_610x410.jpg",
  },
  {
    src: "/images/hostel-room-nile.jpg",
    alt: "Illustrative student hostel room at Nile University of Nigeria",
    credit: "Chris Ikpemi · CC BY-SA 4.0",
    source: "https://commons.wikimedia.org/wiki/File:Nile.University_buildings_STUDENTS_ROOM.jpg",
  },
  {
    src: "/images/hostel-building-knust.jpg",
    alt: "Illustrative hostel building at Kwame Nkrumah University of Science and Technology",
    credit: "Delsek · CC BY-SA 4.0",
    source: "https://commons.wikimedia.org/wiki/File:SPRING_HOSTEL_IN_KNUST.jpg",
  },
  {
    src: "/images/kisii-campus-housing.jpg",
    alt: "Flats near Kisii University College Town Campus",
    credit: "Moshe Njema · CC BY-SA 2.0",
    source: "https://commons.wikimedia.org/wiki/File:Kisii_is_boom_town.jpg",
  },
];

interface RoomCardProps {
  room: Room;
  onBook: (room: Room, unit: RoomUnit) => void;
}

export default function RoomCard({ room, onBook }: RoomCardProps) {
  const [activePhotoIndex, setActivePhotoIndex] = useState(
    (room.id - 1) % ROOM_PHOTOS.length,
  );
  const photo = ROOM_PHOTOS[activePhotoIndex];
  const availableUnits = room.units.filter((unit) => unit.available);
  const [selectedUnitId, setSelectedUnitId] = useState<number | null>(
    () => availableUnits[0]?.id ?? null,
  );
  const selectedUnit = room.units.find((unit) => unit.id === selectedUnitId);
  const detailsUnit = selectedUnit ?? room.units[0];

  return (
    <article className="room-card">
      <div className="room-art">
        <img src={photo.src} alt={photo.alt} loading="lazy" />
        <span className="room-art-label">ILLUSTRATIVE PHOTO</span>
        <span className="room-photo-location">KISII STUDENT LIVING</span>
        <div className="room-gallery" role="group" aria-label={`${room.name} photos`}>
          {ROOM_PHOTOS.map((roomPhoto, index) => (
            <button
              className={`room-gallery-thumb ${index === activePhotoIndex ? "is-active" : ""}`}
              key={roomPhoto.src}
              type="button"
              aria-label={`Show photo ${index + 1}: ${roomPhoto.alt}`}
              aria-pressed={index === activePhotoIndex}
              onClick={() => setActivePhotoIndex(index)}
            >
              <img src={roomPhoto.src} alt="" loading="lazy" />
            </button>
          ))}
        </div>
        <a
          className="photo-credit room-photo-credit"
          href={photo.source}
          target="_blank"
          rel="noreferrer"
          aria-label={`Photo credit: ${photo.credit}. Opens the source in a new tab.`}
        >
          Photo: {photo.credit}
        </a>
      </div>
      <div className="room-card-content">
        <div className="room-card-heading">
          <h3>{room.name}</h3>
          <span
            className={`availability-badge ${availableUnits.length ? "is-available" : "is-booked"}`}
          >
            <span className="badge-dot" aria-hidden="true" />
            {availableUnits.length
              ? `${availableUnits.length} available`
              : "Fully occupied"}
          </span>
        </div>
        <p className="room-description">{room.description}</p>
        <div className="unit-picker">
          <div className="unit-picker-heading">
            <h4>Choose your room</h4>
            <div className="unit-legend" aria-label="Room status legend">
              <span><i className="legend-available" />Available</span>
              <span><i className="legend-occupied" />Occupied</span>
            </div>
          </div>
          <div className="unit-grid" role="group" aria-label={`${room.name} room numbers`}>
            {room.units.map((unit) => {
              const isSelected = selectedUnit?.id === unit.id;
              return (
                <button
                  className={`unit-tile ${unit.available ? "unit-open" : "unit-occupied"} ${isSelected ? "unit-selected" : ""}`}
                  key={unit.id}
                  type="button"
                  disabled={!unit.available}
                  aria-pressed={isSelected}
                  aria-label={`Room ${unit.room_number}, ${unit.available ? "available" : "occupied"}${isSelected ? ", selected" : ""}`}
                  onClick={() => setSelectedUnitId(unit.id)}
                >
                  <strong>{unit.room_number}</strong>
                  <span>{unit.available ? "Available" : "Occupied"}</span>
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
          <button
            className="button button-book"
            type="button"
            disabled={!selectedUnit?.available}
            onClick={() => {
              if (selectedUnit?.available) onBook(room, selectedUnit);
            }}
          >
            {selectedUnit?.available
              ? `Book ${selectedUnit.room_number}`
              : "No units"}
            {selectedUnit?.available && <span aria-hidden="true">→</span>}
          </button>
        </div>
      </div>
    </article>
  );
}
