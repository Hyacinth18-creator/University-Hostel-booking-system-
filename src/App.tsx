import { useCallback, useEffect, useMemo, useState } from "react";
import { getRooms } from "./api";
import BookingModal from "./components/BookingModal";
import Header from "./components/Header";
import PaymentStatus from "./components/PaymentStatus";
import RoomList from "./components/RoomList";
import SearchFilter, {
  type AvailabilityFilter,
  type PriceSort,
} from "./components/SearchFilter";
import Skeleton from "./components/Skeleton";
import type { Room } from "./types";

export default function App() {
  const [rooms, setRooms] = useState<Room[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [search, setSearch] = useState("");
  const [availability, setAvailability] = useState<AvailabilityFilter>("all");
  const [sort, setSort] = useState<PriceSort>("none");
  const [selectedRoom, setSelectedRoom] = useState<Room | null>(null);
  const [retryRoom, setRetryRoom] = useState<Room | null>(null);
  const [activeBookingId, setActiveBookingId] = useState<number | null>(null);

  const loadRooms = useCallback(async () => {
    setIsLoading(true);
    setLoadError("");
    try {
      setRooms(await getRooms());
    } catch (error: unknown) {
      setLoadError(error instanceof Error ? error.message : "Could not load rooms.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadRooms();
  }, [loadRooms]);

  const filteredRooms = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    const result = rooms.filter((room) => {
      const matchesName = room.name.toLocaleLowerCase().includes(query);
      const matchesAvailability =
        availability === "all" ||
        (availability === "available" && room.available) ||
        (availability === "booked" && !room.available);
      return matchesName && matchesAvailability;
    });

    if (sort === "low-high") result.sort((first, second) => first.price - second.price);
    if (sort === "high-low") result.sort((first, second) => second.price - first.price);
    return result;
  }, [availability, rooms, search, sort]);

  const availableCount = rooms.filter((room) => room.available).length;

  function handleBooked(bookingId: number) {
    setRetryRoom(selectedRoom);
    setSelectedRoom(null);
    setActiveBookingId(bookingId);
  }

  function handleTryAgain() {
    setActiveBookingId(null);
    if (retryRoom?.available) setSelectedRoom(retryRoom);
  }

  return (
    <div className="app-shell">
      <Header />
      <main>
        <section className="hero">
          <div className="hero-content">
            <span className="hero-eyebrow"><span /> A MORE THOUGHTFUL STUDENT STAY</span>
            <h1>Your Kisii home<br />away from <span>home.</span></h1>
            <p>
              Find a place that feels right, close to campus. Browse student
              stays and book in minutes with secure M-Pesa payments.
            </p>
            <a className="hero-link" href="#rooms">
              Explore available rooms <span aria-hidden="true">↗</span>
            </a>
            <div className="hero-assurance">
              <span className="assurance-icon" aria-hidden="true">✓</span>
              Easy booking <i /> Pay securely with M-Pesa
            </div>
          </div>
          <div className="hero-visual">
            <img
              className="hero-campus-photo"
              src="/images/kisii-campus-housing.jpg"
              alt="View of flats near Kisii University College Town Campus"
              fetchPriority="high"
            />
            <div className="hero-photo-shade" aria-hidden="true" />
            <span className="hero-location-chip">
              <span aria-hidden="true">⌖</span> KISII, KENYA
            </span>
            <div className="hero-image-caption">
              <span>STUDENT LIVING</span>
              <strong>Find your place in Kisii</strong>
            </div>
            <a
              className="photo-credit hero-photo-credit"
              href="https://commons.wikimedia.org/wiki/File:Kisii_is_boom_town.jpg"
              target="_blank"
              rel="noreferrer"
            >
              Photo: Moshe Njema · CC BY-SA 2.0
            </a>
            <div className="hero-floating-card">
              <span className="floating-icon" aria-hidden="true">⌂</span>
              <span><strong>Feel at home</strong><small>Student stays, made simple</small></span>
            </div>
          </div>
        </section>

        <section className="rooms-section" id="rooms">
          <div className="section-heading">
            <div>
              <span className="section-eyebrow">YOUR SPACE AWAITS</span>
              <h2>Explore our rooms<span className="heading-period">.</span></h2>
            </div>
            {!isLoading && !loadError && (
              <p className="room-count">
                <strong>{availableCount}</strong> of {rooms.length} rooms available
              </p>
            )}
          </div>

          <SearchFilter
            search={search}
            availability={availability}
            sort={sort}
            onSearchChange={setSearch}
            onAvailabilityChange={setAvailability}
            onSortChange={setSort}
          />

          {isLoading ? (
            <Skeleton />
          ) : loadError ? (
            <div className="state-card error-state" role="alert">
              <span className="state-icon" aria-hidden="true">!</span>
              <h3>We couldn’t load the rooms</h3>
              <p>{loadError}</p>
              <button className="button button-primary" type="button" onClick={() => void loadRooms()}>
                Try again
              </button>
            </div>
          ) : filteredRooms.length > 0 ? (
            <RoomList rooms={filteredRooms} onBook={setSelectedRoom} />
          ) : (
            <div className="state-card empty-state">
              <span className="empty-illustration" aria-hidden="true">⌕</span>
              <h3>No rooms match your search</h3>
              <p>Try changing your search or filters to find your space.</p>
              <button
                className="button button-secondary"
                type="button"
                onClick={() => {
                  setSearch("");
                  setAvailability("all");
                  setSort("none");
                }}
              >
                Clear filters
              </button>
            </div>
          )}
        </section>

        <section className="trust-strip" aria-label="Booking benefits">
          <div><span className="trust-icon">✓</span><span>Easy, secure booking</span></div>
          <span className="trust-divider" />
          <div><span className="mpesa-mark">M</span><span>Pay safely with M-Pesa</span></div>
          <span className="trust-divider" />
          <div><span className="trust-icon">♡</span><span>Made for campus life</span></div>
        </section>
      </main>
      <footer className="site-footer">
        <span>© {new Date().getFullYear()} Hostel Booking</span>
        <span>Find your place. Make it yours.</span>
      </footer>

      {selectedRoom && (
        <BookingModal
          room={selectedRoom}
          onClose={() => setSelectedRoom(null)}
          onBooked={handleBooked}
        />
      )}
      {activeBookingId !== null && (
        <PaymentStatus
          bookingId={activeBookingId}
          onClose={() => {
            setActiveBookingId(null);
            setRetryRoom(null);
          }}
          onTryAgain={handleTryAgain}
        />
      )}
    </div>
  );
}
