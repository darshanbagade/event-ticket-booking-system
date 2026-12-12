import {
  CalendarDays,
  Clock,
  MapPin,
  Ticket,
  Users,
  ArrowUpRight,
} from 'lucide-react';

const dateFormatter = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

const timeFormatter = new Intl.DateTimeFormat('en-IN', {
  hour: 'numeric',
  minute: '2-digit',
  hour12: true,
});

const priceFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

export default function EventCard({ event, onBook }) {
  const {
    eventCode,
    name,
    venue,
    category,
    date,
    price,
    availableSeats,
  } = event;

  const eventDate = new Date(date);

  const isSoldOut = availableSeats === 0;
  const isPast = eventDate.getTime() <= Date.now();

  const isBookingDisabled = isSoldOut || isPast;

  return (
    <article
      className="flex h-full min-w-0 flex-col rounded-3xl
                 bg-white p-5 shadow-sm transition-shadow
                 hover:shadow-md sm:p-6"
    >
      {/* Event identity */}
      <div className="flex flex-wrap items-center
                      justify-between gap-2">
        <span className="inline-flex max-w-full items-center
                         rounded-full bg-mint px-3 py-1.5
                         text-xs font-semibold text-forest
                         wrap-break-word">
          {category}
        </span>

        <span className="text-xs font-medium text-forest/50
                         wrap-break-word">
          {eventCode}
        </span>
      </div>

      <h2 className="mt-5 font-serif text-2xl font-semibold
                     leading-snug text-forest wrap-break-word">
        {name}
      </h2>

      {/* Event location and schedule */}
      <div className="mt-5 space-y-3 text-sm text-forest/70">
        <div className="flex items-start gap-3">
          <MapPin
            size={18}
            className="mt-0.5 shrink-0 text-emerald"
            aria-hidden="true"
          />

          <span className="min-w-0 wrap-break-word">
            {venue}
          </span>
        </div>

        <div className="flex items-center gap-3">
          <CalendarDays
            size={18}
            className="shrink-0 text-emerald"
            aria-hidden="true"
          />

          <time dateTime={date}>
            {dateFormatter.format(eventDate)}
          </time>
        </div>

        <div className="flex items-center gap-3">
          <Clock
            size={18}
            className="shrink-0 text-emerald"
            aria-hidden="true"
          />

          <span>{timeFormatter.format(eventDate)}</span>
        </div>
      </div>

      {/* Keep card footers aligned across the grid. */}
      <div className="mt-auto pt-6">
        <div className="border-t border-forest/10 pt-5">
          <div className="flex flex-wrap items-end
                          justify-between gap-4">
            <div>
              <div className="flex items-center gap-1.5
                              text-xs text-forest/50">
                <Ticket size={14} aria-hidden="true" />
                Per ticket
              </div>

              <p className="mt-1 text-2xl font-bold
                            tracking-tight text-forest">
                {priceFormatter.format(price)}
              </p>
            </div>

            <div className="text-right">
              <div
                className={`flex items-center gap-1.5 text-sm
                            font-semibold ${
                  isBookingDisabled
                    ? 'text-forest/50'
                    : 'text-emerald'
                }`}
              >
                <Users size={16} aria-hidden="true" />
                <span>{availableSeats} seats</span>
              </div>

              <p className="mt-1 text-xs text-forest/50">
                {isPast
                  ? 'Event ended'
                  : isSoldOut
                    ? 'Sold out'
                    : 'Available'}
              </p>
            </div>
          </div>
        </div>

        {/* Booking action */}
        <button
          type="button"
          onClick={() => onBook(event)}
          disabled={isBookingDisabled}
          className="mt-5 flex min-h-12 w-full items-center
                     justify-between gap-3 rounded-full
                     bg-forest py-2 pl-5 pr-2
                     text-sm font-semibold text-white
                     transition-opacity hover:opacity-90
                     disabled:bg-forest/10
                     disabled:text-forest/45
                     disabled:opacity-100"
        >
          <span className="flex-1 text-center">
            Book
          </span>

          <span
            className={`flex size-9 shrink-0 items-center
                        justify-center rounded-full ${
              isBookingDisabled
                ? 'bg-white/60 text-forest/40'
                : 'bg-lime text-forest'
            }`}
          >
            <ArrowUpRight size={19} aria-hidden="true" />
          </span>
        </button>
      </div>
    </article>
  );
}