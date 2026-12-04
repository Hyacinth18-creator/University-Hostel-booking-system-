export default function Header() {
  return (
    <header className="site-header">
      <a className="brand" href="/" aria-label="Hostel Booking home">
        <span className="brand-mark" aria-hidden="true">
          <svg viewBox="0 0 32 32" fill="none">
            <path
              d="M5 14.2 16 5l11 9.2v12a1.8 1.8 0 0 1-1.8 1.8H6.8A1.8 1.8 0 0 1 5 26.2v-12Z"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinejoin="round"
            />
            <path
              d="M12 28v-8h8v8M11 14h.01M16 14h.01M21 14h.01"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
          </svg>
        </span>
        <span>Hostel Booking</span>
      </a>
      <div className="header-actions">
        <span className="header-note">
          <span className="status-dot" aria-hidden="true" />
          Kisii University
        </span>
        <a className="header-cta" href="#rooms">
          Find a room <span aria-hidden="true">↗</span>
        </a>
      </div>
    </header>
  );
}
