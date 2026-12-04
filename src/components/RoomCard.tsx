import type { Room } from "../types";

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
];

interface RoomCardProps {
  room: Room;
  onBook: (room: Room) => void;
}

export default function RoomCard({ room, onBook }: RoomCardProps) {
  const photo = ROOM_PHOTOS[(room.id - 1) % ROOM_PHOTOS.length];

  return (
    <article className="room-card">
      <div className="room-art">
        <img src={photo.src} alt={photo.alt} loading="lazy" />
        <span className="room-art-label">ILLUSTRATIVE PHOTO</span>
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
            className={`availability-badge ${room.available ? "is-available" : "is-booked"}`}
          >
            <span className="badge-dot" aria-hidden="true" />
            {room.available ? "Available" : "Booked"}
          </span>
        </div>
        <div className="room-card-bottom">
          <p className="room-price">
            <strong>KES {room.price.toLocaleString("en-KE")}</strong>
            <span>/ month</span>
          </p>
          <button
            className="button button-book"
            type="button"
            disabled={!room.available}
            onClick={() => onBook(room)}
          >
            {room.available ? "Book now" : "Unavailable"}
            {room.available && <span aria-hidden="true">→</span>}
          </button>
        </div>
      </div>
    </article>
  );
}
