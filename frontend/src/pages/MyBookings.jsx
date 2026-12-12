import { useEffect, useRef, useState } from 'react';
import { Navigate, Link } from 'react-router-dom';

import {
  Ticket,
  CalendarDays,
  MapPin,
  Clock,
  AlertCircle,
  LoaderCircle,
  CheckCircle2,
  XCircle,
  ArrowUpRight,
} from 'lucide-react';

import { useAuth } from '../context/AuthContext';

import {
  getMyBookings,
  cancelBooking,
} from '../api/bookings';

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

// Only confirmed bookings for future events can be cancelled.
function canCancelBooking(booking) {
  return (
    booking.status === 'confirmed' &&
    new Date(booking.event.date).getTime() > Date.now()
  );
}

// Reusable backend error banner.
function ErrorBanner({ message }) {
  return (
    <div
      role="alert"
      className="flex items-start gap-3 rounded-2xl
                 border border-red-100 bg-red-50
                 p-4 text-sm text-red-700"
    >
      <AlertCircle
        size={20}
        className="shrink-0"
        aria-hidden="true"
      />

      <p className="min-w-0 leading-relaxed wrap-break-word">
        {message}
      </p>
    </div>
  );
}

// Display an individual booking and its cancellation action.
function BookingCard({
  booking,
  onCancel,
  isCancelling,
  error,
}) {
  const {
    event,
    tickets,
    totalPrice,
    bookedAt,
    status,
  } = booking;

  const eventDate = new Date(event.date);
  const bookingDate = new Date(bookedAt);

  const isConfirmed = status === 'confirmed';
  const canCancel = canCancelBooking(booking);

  return (
    <article
      className="flex h-full min-w-0 flex-col
                 rounded-3xl bg-white p-5
                 shadow-sm sm:p-6"
    >
      {/* Event category and booking status */}
      <div className="flex flex-wrap items-center
                      justify-between gap-3">
        <span className="rounded-full bg-mint px-3 py-1.5
                         text-xs font-semibold text-forest
                         wrap-break-word">
          {event.category}
        </span>

        <span
          className={`inline-flex items-center gap-1.5
                      rounded-full px-3 py-1.5
                      text-xs font-semibold capitalize ${
            isConfirmed
              ? 'bg-emerald/10 text-emerald'
              : 'bg-forest/5 text-forest/60'
          }`}
        >
          {isConfirmed ? (
            <CheckCircle2 size={14} aria-hidden="true" />
          ) : (
            <XCircle size={14} aria-hidden="true" />
          )}

          {status}
        </span>
      </div>

      {/* Event identity */}
      <div className="mt-5">
        <p className="text-xs font-medium tracking-wide
                      text-forest/50 wrap-break-word">
          {event.eventCode}
        </p>

        <h2 className="mt-2 font-serif text-2xl
                       font-semibold leading-snug
                       text-forest wrap-break-word">
          {event.name}
        </h2>
      </div>

      {/* Event location and schedule */}
      <div className="mt-5 space-y-3 text-sm text-forest/70">
        <div className="flex items-start gap-3">
          <MapPin
            size={18}
            className="mt-0.5 shrink-0 text-emerald"
            aria-hidden="true"
          />

          <span className="min-w-0 wrap-break-word">
            {event.venue}
          </span>
        </div>

        <div className="flex items-center gap-3">
          <CalendarDays
            size={18}
            className="shrink-0 text-emerald"
            aria-hidden="true"
          />

          <time dateTime={event.date}>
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

      {/* Ticket quantity and total booking price */}
      <div className="mt-6 grid grid-cols-1 gap-4
                      rounded-2xl bg-mint p-4
                      min-[360px]:grid-cols-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5
                          text-xs font-medium text-forest/60">
            <Ticket size={15} aria-hidden="true" />
            Ticket quantity
          </div>

          <p className="mt-2 text-lg font-bold text-forest">
            {tickets} {tickets === 1 ? 'ticket' : 'tickets'}
          </p>
        </div>

        <div className="min-w-0 min-[360px]:text-right">
          <p className="text-xs font-medium text-forest/60">
            Total price
          </p>

          <p className="mt-2 text-xl font-bold
                        tracking-tight text-forest
                        wrap-break-word">
            {priceFormatter.format(totalPrice)}
          </p>
        </div>
      </div>

      {/* Booking date and cancellation action */}
      <div className="mt-auto pt-5">
        <div className="flex flex-wrap items-center
                        justify-between gap-2
                        border-t border-forest/10 pt-4">
          <span className="text-xs text-forest/50">
            Booked on
          </span>

          <time
            dateTime={bookedAt}
            className="text-sm font-medium text-forest/70"
          >
            {dateFormatter.format(bookingDate)}
          </time>
        </div>

        {error && (
          <div className="mt-4">
            <ErrorBanner message={error} />
          </div>
        )}

        {canCancel ? (
          <button
            type="button"
            onClick={() => onCancel(booking)}
            disabled={isCancelling}
            className="mt-5 inline-flex min-h-12 w-full
                       items-center justify-center gap-2
                       rounded-full border border-red-200
                       px-5 py-3 text-sm font-semibold
                       text-red-700 transition-colors
                       hover:bg-red-50 disabled:opacity-50
                       focus-visible:outline-2
                       focus-visible:outline-offset-2
                       focus-visible:outline-red-500"
          >
            {isCancelling ? (
              <>
                <LoaderCircle
                  size={17}
                  className="animate-spin"
                  aria-hidden="true"
                />

                Cancelling...
              </>
            ) : (
              <>
                <XCircle size={17} aria-hidden="true" />
                Cancel
              </>
            )}
          </button>
        ) : (
          <p className="mt-5 rounded-xl bg-forest/5
                        px-4 py-3 text-center text-xs
                        font-medium text-forest/60">
            {status === 'cancelled'
              ? 'This booking has been cancelled.'
              : 'Cancellation is unavailable after the event starts.'}
          </p>
        )}
      </div>
    </article>
  );
}

export default function MyBookings() {
  const { isAuthenticated } = useAuth();

  const [bookings, setBookings] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  const [cancellingIds, setCancellingIds] = useState([]);
  const [cancelErrors, setCancelErrors] = useState({});
  const [confirmation, setConfirmation] = useState('');

  const pendingCancellations = useRef(new Set());

  // Fetch bookings only for authenticated users.
  useEffect(() => {
    if (!isAuthenticated) return;

    let isActive = true;

    async function loadBookings() {
      try {
        const data = await getMyBookings();

        if (isActive) {
          setBookings(data);
        }
      } catch (error) {
        if (isActive) {
          setError(error.message);
        }
      } finally {
        if (isActive) {
          setIsLoading(false);
        }
      }
    }

    loadBookings();

    // Ignore responses after the page unmounts.
    return () => {
      isActive = false;
    };
  }, [isAuthenticated]);

  async function handleCancel(booking) {
    const bookingId = booking.id;

    // Prevent invalid or duplicate cancellation requests.
    if (
      !isAuthenticated ||
      !canCancelBooking(booking) ||
      pendingCancellations.current.has(bookingId)
    ) {
      return;
    }

    pendingCancellations.current.add(bookingId);

    setCancellingIds((previous) => [
      ...previous,
      bookingId,
    ]);

    setCancelErrors((previous) => ({
      ...previous,
      [bookingId]: '',
    }));

    setConfirmation('');

    try {
      await cancelBooking(bookingId);

      // Preserve existing event details and update only the status.
      setBookings((previous) =>
        previous.map((item) =>
          item.id === bookingId
            ? {
                ...item,
                status: 'cancelled',
              }
            : item
        )
      );

      setConfirmation('Booking cancelled successfully.');
    } catch (error) {
      setCancelErrors((previous) => ({
        ...previous,
        [bookingId]: error.message,
      }));
    } finally {
      pendingCancellations.current.delete(bookingId);

      setCancellingIds((previous) =>
        previous.filter((id) => id !== bookingId)
      );
    }
  }

  // Redirect guests without making an API request.
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return (
    <main className="mx-auto w-full max-w-7xl
                     px-4 pb-12 pt-8
                     sm:px-6 sm:pt-12 lg:px-8">
      {/* Page heading */}
      <header className="mb-8">
        <div className="mb-4 inline-flex items-center gap-2
                        rounded-full bg-lime px-3 py-1.5
                        text-xs font-semibold text-forest">
          <Ticket size={15} aria-hidden="true" />
          Your experiences
        </div>

        <h1 className="font-serif text-4xl font-semibold
                       tracking-tight text-forest
                       sm:text-5xl lg:text-6xl">
          My Bookings
        </h1>

        <p className="mt-3 max-w-xl text-sm
                      leading-relaxed text-forest/65
                      sm:text-base">
          View your tickets, manage your reservations,
          and keep track of your upcoming experiences.
        </p>
      </header>

      {/* Cancellation confirmation */}
      {confirmation && (
        <div
          role="status"
          className="mb-6 flex items-start gap-3
                     rounded-2xl border border-emerald/20
                     bg-white p-4 text-sm
                     font-semibold text-forest sm:p-5"
        >
          <CheckCircle2
            size={22}
            className="shrink-0 text-emerald"
            aria-hidden="true"
          />

          <p className="min-w-0 leading-relaxed">
            {confirmation}
          </p>
        </div>
      )}

      <section
        aria-label="Your bookings"
        aria-busy={isLoading}
      >
        {isLoading ? (
          /* Loading state */
          <div
            role="status"
            className="flex min-h-60 flex-col items-center
                       justify-center gap-3 rounded-3xl
                       bg-white p-8 text-forest/70"
          >
            <LoaderCircle
              size={28}
              className="animate-spin text-emerald"
              aria-hidden="true"
            />

            <p className="text-sm">
              Loading your bookings...
            </p>
          </div>
        ) : error ? (
          /* Backend error state */
          <ErrorBanner message={error} />
        ) : bookings.length === 0 ? (
          /* Empty state */
          <div className="flex min-h-72 flex-col
                          items-center justify-center
                          rounded-3xl bg-white
                          px-6 py-12 text-center">
            <div className="mb-5 flex size-16
                            items-center justify-center
                            rounded-full bg-mint
                            text-emerald">
              <Ticket size={28} aria-hidden="true" />
            </div>

            <h2 className="font-serif text-2xl
                           font-semibold text-forest">
              No bookings yet
            </h2>

            <p className="mt-2 max-w-sm text-sm
                          leading-relaxed text-forest/60">
              Discover upcoming events and book your
              first experience with SeatCraft.
            </p>

            <Link
              to="/"
              className="mt-6 inline-flex items-center
                         gap-3 rounded-full bg-forest
                         py-2 pl-5 pr-2 text-sm
                         font-semibold text-white
                         transition-opacity hover:opacity-90"
            >
              Explore Events

              <span className="flex size-9 items-center
                               justify-center rounded-full
                               bg-lime text-forest">
                <ArrowUpRight
                  size={18}
                  aria-hidden="true"
                />
              </span>
            </Link>
          </div>
        ) : (
          /* Booking list */
          <>
            <div className="mb-5 flex flex-wrap
                            items-center justify-between
                            gap-3">
              <p className="text-sm font-medium text-forest/60">
                {bookings.length}{' '}
                {bookings.length === 1 ? 'booking' : 'bookings'}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-5
                            md:grid-cols-2">
              {bookings.map((booking) => (
                <BookingCard
                  key={booking.id}
                  booking={booking}
                  onCancel={handleCancel}
                  isCancelling={cancellingIds.includes(
                    booking.id
                  )}
                  error={cancelErrors[booking.id]}
                />
              ))}
            </div>
          </>
        )}
      </section>
    </main>
  );
}