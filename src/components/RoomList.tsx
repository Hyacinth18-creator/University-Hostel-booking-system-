import type { Room, RoomUnit } from "../types";
import RoomCard from "./RoomCard";

interface RoomListProps {
  rooms: Room[];
  onBook: (room: Room, unit: RoomUnit) => void;
  onInspect: (room: Room, unit?: RoomUnit) => void;
}

export default function RoomList({ rooms, onBook, onInspect }: RoomListProps) {
  return (
    <div className="room-grid">
      {rooms.map((room) => (
        <RoomCard key={room.id} room={room} onBook={onBook} onInspect={onInspect} />
      ))}
    </div>
  );
}
