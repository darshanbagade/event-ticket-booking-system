import { useState } from 'react';
import { Search, RotateCcw } from 'lucide-react';

const initialFilters = {
  name: '',
  venue: '',
  category: '',
  startDate: '',
  endDate: '',
  minPrice: '',
  maxPrice: '',
};

const inputClass =
  'w-full min-w-0 rounded-xl border border-forest/15 ' +
  'bg-white px-4 py-3 text-sm text-forest outline-none ' +
  'placeholder:text-forest/40 transition-colors ' +
  'focus:border-emerald focus:ring-2 focus:ring-emerald/10';

// Reusable filter input with an accessible label.
function FilterInput({ label, name, ...props }) {
  return (
    <div className="min-w-0">
      <label
        htmlFor={`filter-${name}`}
        className="mb-2 block text-sm font-semibold text-forest"
      >
        {label}
      </label>

      <input
        id={`filter-${name}`}
        name={name}
        className={inputClass}
        {...props}
      />
    </div>
  );
}

export default function SearchFilterBar({
  onSearch,
  onClear,
  isLoading = false,
}) {
  const [filters, setFilters] = useState(initialFilters);

  function handleChange(event) {
    const { name, value } = event.target;

    setFilters((previous) => ({
      ...previous,
      [name]: value,
    }));
  }

  function handleSubmit(event) {
    event.preventDefault();
    onSearch(filters);
  }

  function handleClear() {
    setFilters({ ...initialFilters });
    onClear();
  }

  return (
    <section
      aria-label="Search and filter events"
      className="rounded-3xl bg-white p-5 shadow-sm sm:p-6"
    >
      <form onSubmit={handleSubmit}>
        {/* Primary search fields */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2
                        lg:grid-cols-3">
          <FilterInput
            label="Name"
            name="name"
            type="text"
            placeholder="Search by event name"
            value={filters.name}
            onChange={handleChange}
          />

          <FilterInput
            label="Venue"
            name="venue"
            type="text"
            placeholder="Search by venue"
            value={filters.venue}
            onChange={handleChange}
          />

          <FilterInput
            label="Category"
            name="category"
            type="text"
            placeholder="Music, Sports, Technology..."
            value={filters.category}
            onChange={handleChange}
          />
        </div>

        {/* Date and price ranges */}
        <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-2">
          <fieldset className="min-w-0">
            <legend className="mb-3 text-xs font-semibold
                               uppercase tracking-wider text-forest/50">
              Date range
            </legend>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FilterInput
                label="Start Date"
                name="startDate"
                type="date"
                value={filters.startDate}
                onChange={handleChange}
              />

              <FilterInput
                label="End Date"
                name="endDate"
                type="date"
                min={filters.startDate || undefined}
                value={filters.endDate}
                onChange={handleChange}
              />
            </div>
          </fieldset>

          <fieldset className="min-w-0">
            <legend className="mb-3 text-xs font-semibold
                               uppercase tracking-wider text-forest/50">
              Price range (₹)
            </legend>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FilterInput
                label="Min Price"
                name="minPrice"
                type="number"
                min="0"
                step="any"
                placeholder="0"
                value={filters.minPrice}
                onChange={handleChange}
              />

              <FilterInput
                label="Max Price"
                name="maxPrice"
                type="number"
                min={filters.minPrice || '0'}
                step="any"
                placeholder="Any price"
                value={filters.maxPrice}
                onChange={handleChange}
              />
            </div>
          </fieldset>
        </div>

        {/* Filter actions */}
        <div className="mt-6 flex flex-col gap-3
                        border-t border-forest/10 pt-5
                        sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={handleClear}
            disabled={isLoading}
            className="inline-flex min-h-11 items-center justify-center
                       gap-2 rounded-full border border-forest/15
                       px-5 py-3 text-sm font-semibold text-forest
                       transition-colors hover:bg-mint
                       disabled:opacity-50"
          >
            <RotateCcw size={16} aria-hidden="true" />
            Clear Filters
          </button>

          <button
            type="submit"
            disabled={isLoading}
            className="inline-flex min-h-11 items-center justify-center
                       gap-3 rounded-full bg-forest py-2 pl-6 pr-2
                       text-sm font-semibold text-white
                       transition-opacity hover:opacity-90
                       disabled:opacity-50"
          >
            Search

            <span className="flex size-8 items-center justify-center
                             rounded-full bg-lime text-forest">
              <Search size={17} aria-hidden="true" />
            </span>
          </button>
        </div>
      </form>
    </section>
  );
}