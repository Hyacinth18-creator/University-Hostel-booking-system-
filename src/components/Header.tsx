interface HeaderProps {
  onOpenLookup: () => void;
  onToggleAdmin: () => void;
  showAdmin: boolean;
}

export default function Header({
  onOpenLookup,
  onToggleAdmin,
  showAdmin,
}: HeaderProps) {
  return (
    <header className="site-header">
      <a className="brand" href="/" aria-label="Kisii University Hostels home">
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
        <span>Kisii Stays</span>
      </a>
      <div className="header-actions">
        <span className="header-note">
          <span className="status-dot" aria-hidden="true" />
          Kisii University
        </span>
        <button
          className="header-link-btn"
          type="button"
          onClick={onOpenLookup}
        >
          Track booking
        </button>
        {showAdmin && (
          <button
            className="header-link-btn"
            type="button"
            onClick={onToggleAdmin}
          >
            Back to rooms
          </button>
        )}
        <a className="header-cta" href="#rooms">
          Find a room <span aria-hidden="true">↗</span>
        </a>
      </div>
    </header>
  );
}
