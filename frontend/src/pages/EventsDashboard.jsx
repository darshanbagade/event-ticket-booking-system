import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import {
  AlertCircle,
  CalendarDays,
  SearchX,
  LoaderCircle,
  CheckCircle2,
  X,
} from 'lucide-react';

import {
  getUpcomingEvents,
  searchEvents,
} from '../api/events';

import { useAuth } from '../context/AuthContext';

import SearchFilterBar from '../components/SearchFilterBar';
import EventCard from '../components/EventCard';
import BookingModal from '../components/BookingModal';

export default function EventsDashboard() {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();

  const [events, setEvents] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [isSearching, setIsSearching] = useState(false);

  const [selectedEvent, setSelectedEvent] = useState(null);
  const [confirmation, setConfirmation] = useState('');

  const requestId = useRef(0);

  // Fetch upcoming events when the dashboard opens.
  useEffect(() => {
    const currentRequest = ++requestId.current;

    async function loadEvents() {
      try {
        const data = await getUpcomingEvents();

        if (currentRequest === requestId.current) {
          setEvents(data);
        }
      } catch (error) {
        if (currentRequest === requestId.current) {
          setError(error.message);
        }
      } finally {
        if (currentRequest === requestId.current) {
          setIsLoading(false);
        }
      }
    }

    loadEvents();

    // Ignore outdated responses after unmounting.
    return () => {
      requestId.current += 1;
    };
  }, []);

  // Shared request handling for search and reset.
  async function fetchEvents(request, searching) {
    const currentRequest = ++requestId.current;

    setIsLoading(true);
    setError('');
    setIsSearching(searching);

    try {
      const data = await request();

      if (currentRequest === requestId.current) {
        setEvents(data);
      }
    } catch (error) {
      if (currentRequest === requestId.current) {
        setEvents([]);
        setError(error.message);
      }
    } finally {
      if (currentRequest === requestId.current) {
        setIsLoading(false);
      }
    }
  }

  function handleSearch(filters) {
    const hasFilters = Object.values(filters).some(
      (value) => String(value ?? '').trim() !== ''
    );

    if (!hasFilters) {
      return handleClear();
    }

    return fetchEvents(() => searchEvents(filters), true);
  }

  function handleClear() {
    return fetchEvents(getUpcomingEvents, false);
  }

  // Only authenticated users can open the booking modal.
  function handleBook(event) {
    if (!isAuthenticated) {
      navigate('/login');
      return;
    }

    if (
      event.availableSeats === 0 ||
      new Date(event.date).getTime() <= Date.now()
    ) {
      return;
    }

    setConfirmation('');
    setSelectedEvent(event);
  }

  function handleCloseBooking() {
    setSelectedEvent(null);
  }

  // Update only the booked event after backend confirmation.
  function handleBookingSuccess(booking) {
    setEvents((previousEvents) =>
      previousEvents.map((event) =>
        event.id === booking.eventId
          ? {
              ...event,
              availableSeats: Math.max(
                0,
                event.availableSeats - booking.tickets
              ),
            }
          : event
      )
    );

    setConfirmation(
      `Booking confirmed! ${booking.tickets} ${
        booking.tickets === 1 ? 'ticket' : 'tickets'
      } booked successfully.`
    );

    setSelectedEvent(null);
  }

  return (
    <main className="mx-auto w-full max-w-7xl px-4
                     pb-12 pt-8 sm:px-6 sm:pt-12 lg:px-8">
      {/* Page heading */}
      <header className="mb-8">
        <div className="mb-4 inline-flex items-center gap-2
                        rounded-full bg-lime px-3 py-1.5
                        text-xs font-semibold text-forest">
          <CalendarDays size={15} aria-hidden="true" />
          Discover experiences
        </div>

        <h1 className="font-serif text-4xl font-semibold
                       tracking-tight text-forest
                       sm:text-5xl lg:text-6xl">
          Upcoming Events
        </h1>

        <p className="mt-3 max-w-xl text-sm leading-relaxed
                      text-forest/65 sm:text-base">
          Find events you love, explore new experiences,
          and discover what's happening next.
        </p>
      </header>

      {/* Booking confirmation */}
      {confirmation && (
        <div
          role="status"
          className="mb-6 flex items-center gap-3
                     rounded-2xl border border-emerald/20
                     bg-white p-4 sm:p-5"
        >
          <div className="flex size-11 shrink-0 items-center
                          justify-center rounded-full
                          bg-mint text-emerald">
            <CheckCircle2 size={23} aria-hidden="true" />
          </div>

          <p className="min-w-0 flex-1 text-sm font-semibold
                        leading-relaxed text-forest
                        wrap-break-word">
            {confirmation}
          </p>

          <button
            type="button"
            onClick={() => setConfirmation('')}
            aria-label="Dismiss confirmation"
            className="flex size-11 shrink-0 items-center
                       justify-center rounded-full
                       text-forest/60 hover:bg-mint"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>
      )}

      <SearchFilterBar
        onSearch={handleSearch}
        onClear={handleClear}
        isLoading={isLoading}
      />

      {/* Event results */}
      <section
        aria-label="Event results"
        aria-busy={isLoading}
        className="mt-8"
      >
        {isLoading ? (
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

            <p className="text-sm">Loading events...</p>
          </div>
        ) : error ? (
          <div
            role="alert"
            className="flex items-start gap-3 rounded-2xl
                       border border-red-100 bg-red-50
                       p-5 text-sm text-red-700"
          >
            <AlertCircle
              size={20}
              className="shrink-0"
              aria-hidden="true"
            />

            <div className="min-w-0">
              <p className="font-semibold">
                Something went wrong
              </p>

              <p className="mt-1 wrap-break-word">
                {error}
              </p>
            </div>
          </div>
        ) : events.length === 0 ? (
          <div className="flex min-h-64 flex-col items-center
                          justify-center rounded-3xl bg-white
                          px-6 py-12 text-center">
            <div className="mb-5 flex size-16 items-center
                            justify-center rounded-full
                            bg-mint text-emerald">
              {isSearching ? (
                <SearchX size={28} aria-hidden="true" />
              ) : (
                <CalendarDays size={28} aria-hidden="true" />
              )}
            </div>

            <h2 className="font-serif text-2xl
                           font-semibold text-forest">
              {isSearching
                ? 'No matching events'
                : 'No upcoming events'}
            </h2>

            <p className="mt-2 max-w-sm text-sm leading-relaxed
                          text-forest/60">
              {isSearching
                ? 'Try changing your filters to find more events.'
                : 'Check back soon for new events and experiences.'}
            </p>
          </div>
        ) : (
          <>
            <div className="mb-5 flex flex-wrap items-center
                            justify-between gap-3">
              <h2 className="font-serif text-2xl
                             font-semibold text-forest">
                {isSearching ? 'Search results' : 'Explore events'}
              </h2>

              <p
                aria-live="polite"
                className="text-sm font-medium text-forest/60"
              >
                {events.length}{' '}
                {events.length === 1 ? 'event' : 'events'} found
              </p>
            </div>

            <div className="grid grid-cols-1 gap-5
                            sm:grid-cols-2 lg:grid-cols-3">
              {events.map((event) => (
                <EventCard
                  key={event.id}
                  event={event}
                  onBook={handleBook}
                />
              ))}
            </div>
          </>
        )}
      </section>

      {/* Mount the modal only when an event is selected. */}
      {selectedEvent && (
        <BookingModal
          key={selectedEvent.id}
          event={selectedEvent}
          onClose={handleCloseBooking}
          onSuccess={handleBookingSuccess}
        />
      )}
    </main>
  );
}