export default function Skeleton() {
  return (
    <div className="room-grid" aria-label="Loading rooms" aria-busy="true">
      {Array.from({ length: 6 }, (_, index) => (
        <div className="room-card skeleton-card" key={index}>
          <div className="skeleton skeleton-art" />
          <div className="skeleton-card-content">
            <div className="skeleton skeleton-title" />
            <div className="skeleton skeleton-line" />
            <div className="skeleton skeleton-button" />
          </div>
        </div>
      ))}
      <span className="sr-only">Loading available rooms…</span>
    </div>
  );
}
