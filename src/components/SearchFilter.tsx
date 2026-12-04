export type AvailabilityFilter = "all" | "available" | "booked";
export type PriceSort = "none" | "low-high" | "high-low";

interface SearchFilterProps {
  search: string;
  availability: AvailabilityFilter;
  sort: PriceSort;
  onSearchChange: (value: string) => void;
  onAvailabilityChange: (value: AvailabilityFilter) => void;
  onSortChange: (value: PriceSort) => void;
}

export default function SearchFilter({
  search,
  availability,
  sort,
  onSearchChange,
  onAvailabilityChange,
  onSortChange,
}: SearchFilterProps) {
  return (
    <section className="filter-bar" aria-label="Find a room">
      <label className="search-field">
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <circle cx="10.8" cy="10.8" r="6.8" />
          <path d="m16 16 4 4" />
        </svg>
        <input
          type="search"
          placeholder="Search rooms"
          value={search}
          onChange={(event) => onSearchChange(event.target.value)}
          aria-label="Search rooms by name"
        />
      </label>

      <label className="select-field">
        <span className="sr-only">Availability</span>
        <select
          value={availability}
          onChange={(event) =>
            onAvailabilityChange(event.target.value as AvailabilityFilter)
          }
          aria-label="Filter by availability"
        >
          <option value="all">All rooms</option>
          <option value="available">Available</option>
          <option value="booked">Fully occupied</option>
        </select>
      </label>

      <label className="select-field">
        <span className="sr-only">Sort by price</span>
        <select
          value={sort}
          onChange={(event) => onSortChange(event.target.value as PriceSort)}
          aria-label="Sort by price"
        >
          <option value="none">Sort by price</option>
          <option value="low-high">Price: low to high</option>
          <option value="high-low">Price: high to low</option>
        </select>
      </label>
    </section>
  );
}
