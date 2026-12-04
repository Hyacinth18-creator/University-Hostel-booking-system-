import type { Room } from "../types";
import type { RoomUnit } from "../types";
import RoomCard from "./RoomCard";

interface RoomListProps {
  rooms: Room[];
  onBook: (room: Room, unit: RoomUnit) => void;
}

export default function RoomList({ rooms, onBook }: RoomListProps) {
  return (
    <div className="room-grid">
      {rooms.map((room) => (
        <RoomCard key={room.id} room={room} onBook={onBook} />
      ))}
    </div>
  );
}
