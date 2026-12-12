import {
  CalendarDays,
  Clock,
  MapPin,
  Ticket,
  Users,
  Pencil,
  Plus,
  Trash2,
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

export default function AdminEventCard({
  event,
  onEdit,
  onDelete,
  onAddSeats,
}) {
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

  return (
    <article
      className="flex h-full min-w-0 flex-col
                 rounded-3xl bg-white p-5
                 shadow-sm sm:p-6"
    >
      {/* Event identity */}
      <div className="flex flex-wrap items-center
                      justify-between gap-2">
        <span className="max-w-full rounded-full
                         bg-mint px-3 py-1.5
                         text-xs font-semibold
                         text-forest wrap-break-word">
          {category}
        </span>

        <span className="text-xs font-medium
                         text-forest/50 wrap-break-word">
          {eventCode}
        </span>
      </div>

      <h2 className="mt-5 font-serif text-2xl
                     font-semibold leading-snug
                     text-forest wrap-break-word">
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

          <span>
            {timeFormatter.format(eventDate)}
          </span>
        </div>
      </div>

      {/* Event price and availability */}
      <div className="mt-auto pt-6">
        <div className="flex flex-wrap items-end
                        justify-between gap-4
                        rounded-2xl bg-mint p-4">
          <div className="min-w-0">
            <p className="flex items-center gap-1.5
                          text-xs text-forest/60">
              <Ticket size={14} aria-hidden="true" />
              Per ticket
            </p>

            <p className="mt-1 text-2xl font-bold
                          tracking-tight wrap-break-word">
              {priceFormatter.format(price)}
            </p>
          </div>

          <div>
            <p className="flex items-center gap-1.5
                          text-sm font-semibold
                          text-emerald">
              <Users size={16} aria-hidden="true" />

              <span>{availableSeats} seats</span>
            </p>

            <p className="mt-1 text-xs text-forest/50">
              {isPast
                ? 'Event ended'
                : isSoldOut
                  ? 'Sold out'
                  : 'Available'}
            </p>
          </div>
        </div>

        {/* Admin actions */}
        <div className="mt-5 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => onEdit(event)}
            className="flex min-h-11 items-center
                       justify-center gap-2 rounded-full
                       border border-forest/15 px-3 py-2
                       text-sm font-semibold text-forest
                       hover:bg-mint"
          >
            <Pencil size={16} aria-hidden="true" />
            Edit
          </button>

          <button
            type="button"
            onClick={() => onDelete(event)}
            className="flex min-h-11 items-center
                       justify-center gap-2 rounded-full
                       border border-red-200 px-3 py-2
                       text-sm font-semibold text-red-700
                       hover:bg-red-50"
          >
            <Trash2 size={16} aria-hidden="true" />
            Delete
          </button>

          <button
            type="button"
            onClick={() => onAddSeats(event)}
            className="col-span-2 flex min-h-12
                       items-center justify-between
                       gap-3 rounded-full bg-forest
                       py-2 pl-5 pr-2 text-sm
                       font-semibold text-white
                       hover:opacity-90"
          >
            <span className="flex-1 text-center">
              Add Seats
            </span>

            <span className="flex size-9 shrink-0
                             items-center justify-center
                             rounded-full bg-lime
                             text-forest">
              <Plus size={19} aria-hidden="true" />
            </span>
          </button>
        </div>
      </div>
    </article>
  );
}