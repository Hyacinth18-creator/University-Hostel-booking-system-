import { useCallback, useEffect, useMemo, useState } from "react";
import { getRooms } from "./api";
import AdminPanel from "./components/AdminPanel";
import BookingLookupModal from "./components/BookingLookupModal";
import BookingModal from "./components/BookingModal";
import Header from "./components/Header";
import PaymentStatus from "./components/PaymentStatus";
import RoomDetailModal from "./components/RoomDetailModal";
import RoomList from "./components/RoomList";
import SearchFilter, {
  type AvailabilityFilter,
  type PriceSort,
} from "./components/SearchFilter";
import Skeleton from "./components/Skeleton";
import type { BookingConfirmation, BookingSelection, Room, RoomUnit } from "./types";

export default function App() {
  const [rooms, setRooms] = useState<Room[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [search, setSearch] = useState("");
  const [availability, setAvailability] = useState<AvailabilityFilter>("all");
  const [sort, setSort] = useState<PriceSort>("none");

  const [detailSelection, setDetailSelection] = useState<{
    room: Room;
    unit?: RoomUnit;
  } | null>(null);
  const [bookingSelection, setBookingSelection] = useState<BookingSelection | null>(
    null,
  );
  const [retrySelection, setRetrySelection] = useState<BookingSelection | null>(
    null,
  );
  const [confirmation, setConfirmation] = useState<BookingConfirmation | null>(
    null,
  );
  const [showLookup, setShowLookup] = useState(false);
  const [showAdmin, setShowAdmin] = useState(false);

  const loadRooms = useCallback(async () => {
    setIsLoading(true);
    setLoadError("");
    try {
      setRooms(await getRooms());
    } catch (error: unknown) {
      setLoadError(
        error instanceof Error ? error.message : "Could not load rooms.",
      );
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
      const matchesName =
        room.name.toLocaleLowerCase().includes(query) ||
        (room.hostel?.name.toLocaleLowerCase().includes(query) ?? false) ||
        (room.hostel?.area.toLocaleLowerCase().includes(query) ?? false);
      const hasAvailableUnits = room.units.some(
        (unit) => unit.available && unit.status !== "held",
      );
      const matchesAvailability =
        availability === "all" ||
        (availability === "available" && hasAvailableUnits) ||
        (availability === "booked" && !hasAvailableUnits);
      return matchesName && matchesAvailability;
    });

    if (sort === "low-high") result.sort((a, b) => a.price - b.price);
    if (sort === "high-low") result.sort((a, b) => b.price - a.price);
    return result;
  }, [availability, rooms, search, sort]);

  const totalUnits = rooms.reduce((total, room) => total + room.units.length, 0);
  const availableCount = rooms.reduce(
    (total, room) =>
      total +
      room.units.filter((unit) => unit.available && unit.status !== "held")
        .length,
    0,
  );

  function handleBooked(bookingConfirmation: BookingConfirmation) {
    setRetrySelection(bookingConfirmation.selection);
    setBookingSelection(null);
    setConfirmation(bookingConfirmation);
    void loadRooms();
  }

  function handleTryAgain() {
    setConfirmation(null);
    void loadRooms();
    if (retrySelection) {
      setBookingSelection(retrySelection);
    }
  }

  return (
    <div className="app-shell">
      <Header
        onOpenLookup={() => setShowLookup(true)}
        onToggleAdmin={() => setShowAdmin((prev) => !prev)}
        showAdmin={showAdmin}
      />

      <main>
        {showAdmin ? (
          <AdminPanel onInventoryChanged={() => void loadRooms()} />
        ) : (
          <>
            <section className="hero">
              <div className="hero-content">
                <span className="hero-eyebrow">
                  <span className="hero-eyebrow-dot" />
                  MWEMBE · KISII TOWN · NYAURA
                </span>
                <h1>
                  Your Kisii home
                  <br />
                  away from <span>home.</span>
                </h1>
                <p className="hero-lead">
                  Verified student residences within walking distance of Kisii
                  University. Pick your exact unit, hold it for five minutes,
                  and confirm instantly via M-Pesa.
                </p>

                <div className="hero-cta-row">
                  <a className="hero-link" href="#rooms">
                    Explore available units <span aria-hidden="true">↗</span>
                  </a>
                  <button
                    className="hero-track-btn"
                    type="button"
                    onClick={() => setShowLookup(true)}
                  >
                    Track existing booking
                  </button>
                </div>

                <div className="hero-meta-strip">
                  <span>
                    <strong>5-min hold</strong> while you enter your PIN
                  </span>
                  <span>
                    <strong>Instant receipt</strong> &amp; check-in code
                  </span>
                </div>
              </div>

              <div className="hero-visual">
                <img
                  className="hero-campus-photo"
                  src="/images/kisii-campus-housing.jpg"
                  alt="Residential student flats near Kisii University College Town Campus"
                  fetchPriority="high"
                />
                <div className="hero-photo-shade" aria-hidden="true" />
                <span className="hero-location-chip">
                  <span aria-hidden="true">⌖</span> KISII, KENYA
                </span>
                <div className="hero-image-caption">
                  <div>
                    <small>KISII UNIVERSITY LIVING</small>
                    <strong>Walkable, quiet student stays</strong>
                  </div>
                  <a
                    className="photo-credit"
                    href="https://commons.wikimedia.org/wiki/File:Kisii_is_boom_town.jpg"
                    target="_blank"
                    rel="noreferrer"
                  >
                    Photo: Moshe Njema · CC BY-SA 2.0
                  </a>
                </div>
              </div>
            </section>

            <section className="rooms-section" id="rooms">
              <div className="section-heading">
                <div>
                  <span className="section-eyebrow">LIVE UNIT INVENTORY</span>
                  <h2>
                    Explore our rooms<span className="heading-period">.</span>
                  </h2>
                </div>
                {!isLoading && !loadError && (
                  <p className="room-count">
                    <strong>{availableCount}</strong> of {totalUnits} units
                    available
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
                  <button
                    className="button button-primary"
                    type="button"
                    onClick={() => void loadRooms()}
                  >
                    Try again
                  </button>
                </div>
              ) : filteredRooms.length > 0 ? (
                <RoomList
                  rooms={filteredRooms}
                  onBook={(room, unit) => setBookingSelection({ room, unit })}
                  onInspect={(room, unit) => setDetailSelection({ room, unit })}
                />
              ) : (
                <div className="state-card empty-state">
                  <span className="empty-illustration" aria-hidden="true">⌕</span>
                  <h3>No rooms match your search</h3>
                  <p>
                    Try searching by room name or area (Mwembe, Kisii Town,
                    Nyaura) or clear your filters.
                  </p>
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
              <div>
                <span className="trust-icon">✓</span>
                <span>Locked 5-minute unit hold</span>
              </div>
              <span className="trust-divider" />
              <div>
                <span className="mpesa-mark">M</span>
                <span>Verified Safaricom M-Pesa STK Push</span>
              </div>
              <span className="trust-divider" />
              <div>
                <span className="trust-icon">◈</span>
                <span>Server-issued check-in codes</span>
              </div>
            </section>
          </>
        )}
      </main>

      <footer className="site-footer">
        <span>© {new Date().getFullYear()} Kisii Stays · Kisii University Student Accommodation</span>
        <div className="footer-links">
          <button
            className="footer-link-btn"
            type="button"
            onClick={() => setShowLookup(true)}
          >
            Track Booking
          </button>
          <button
            className="footer-link-btn"
            type="button"
            onClick={() => setShowAdmin((prev) => !prev)}
          >
            {showAdmin ? "Student View" : "Hostel Operations"}
          </button>
        </div>
      </footer>

      {detailSelection && (
        <RoomDetailModal
          room={detailSelection.room}
          initialUnit={detailSelection.unit}
          onClose={() => setDetailSelection(null)}
          onBook={(room, unit) => {
            setDetailSelection(null);
            setBookingSelection({ room, unit });
          }}
        />
      )}

      {bookingSelection && (
        <BookingModal
          room={bookingSelection.room}
          unit={bookingSelection.unit}
          onClose={() => setBookingSelection(null)}
          onBooked={handleBooked}
        />
      )}

      {confirmation && (
        <PaymentStatus
          confirmation={confirmation}
          onClose={() => {
            setConfirmation(null);
            setRetrySelection(null);
            void loadRooms();
          }}
          onTryAgain={handleTryAgain}
          onSettled={() => void loadRooms()}
        />
      )}

      {showLookup && (
        <BookingLookupModal onClose={() => setShowLookup(false)} />
      )}
    </div>
  );
}
