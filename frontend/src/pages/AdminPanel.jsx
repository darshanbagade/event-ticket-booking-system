import { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';

import {
  ShieldCheck,
  CalendarDays,
  Plus,
  AlertCircle,
  LoaderCircle,
  CheckCircle2,
  X,
} from 'lucide-react';

import { useAuth } from '../context/AuthContext';
import { getUpcomingEvents } from '../api/events';

import AdminEventCard from '../components/admin/AdminEventCard';
import EventFormModal from '../components/admin/EventFormModal';
import DeleteEventModal from '../components/admin/DeleteEventModal';
import AddSeatsModal from '../components/admin/AddSeatsModal';

export default function AdminPanel() {
  const { isAuthenticated, isAdmin } = useAuth();

  const [events, setEvents] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  const [activeModal, setActiveModal] = useState(null);
  const [confirmation, setConfirmation] = useState('');

  // Fetch events only for authenticated administrators.
  useEffect(() => {
    if (!isAuthenticated || !isAdmin) return;

    let isActive = true;

    async function loadEvents() {
      try {
        const data = await getUpcomingEvents();

        if (isActive) {
          setEvents(data);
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

    loadEvents();

    // Ignore responses after the page unmounts.
    return () => {
      isActive = false;
    };
  }, [isAuthenticated, isAdmin]);

  function openModal(type, event = null) {
    setConfirmation('');

    setActiveModal({
      type,
      event,
    });
  }

  function closeModal() {
    setActiveModal(null);
  }

  // Add the newly created event to the existing list.
  function handleCreateSuccess(createdEvent) {
    setEvents((previous) => [
      ...previous,
      createdEvent,
    ]);

    setConfirmation('Event created successfully.');
    closeModal();
  }

  // Replace only the event that was updated.
  function replaceEvent(updatedEvent) {
    setEvents((previous) =>
      previous.map((event) =>
        event.id === updatedEvent.id
          ? { ...event, ...updatedEvent }
          : event
      )
    );
  }

  function handleUpdateSuccess(updatedEvent) {
    replaceEvent(updatedEvent);

    setConfirmation('Event updated successfully.');
    closeModal();
  }

  function handleDeleteSuccess(eventId) {
    setEvents((previous) =>
      previous.filter((event) => event.id !== eventId)
    );

    setConfirmation('Event deleted successfully.');
    closeModal();
  }

  function handleAddSeatsSuccess(updatedEvent) {
    replaceEvent(updatedEvent);

    setConfirmation('Seats added successfully.');
    closeModal();
  }

  // Prevent unauthorized access before rendering admin controls.
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (!isAdmin) {
    return <Navigate to="/" replace />;
  }

  return (
    <main className="mx-auto w-full max-w-7xl
                     px-4 pb-12 pt-8
                     sm:px-6 sm:pt-12 lg:px-8">
      {/* Page heading and primary action */}
      <header className="mb-8 flex flex-col gap-5
                         sm:flex-row sm:items-end
                         sm:justify-between">
        <div className="min-w-0">
          <div className="mb-4 inline-flex items-center
                          gap-2 rounded-full bg-lime
                          px-3 py-1.5 text-xs
                          font-semibold text-forest">
            <ShieldCheck size={15} aria-hidden="true" />
            Admin workspace
          </div>

          <h1 className="font-serif text-4xl
                         font-semibold tracking-tight
                         text-forest sm:text-5xl
                         lg:text-6xl">
            Manage Events
          </h1>

          <p className="mt-3 max-w-xl text-sm
                        leading-relaxed text-forest/65
                        sm:text-base">
            Create events, manage event details,
            and control ticket availability.
          </p>
        </div>

        <button
          type="button"
          onClick={() => openModal('create')}
          disabled={isLoading}
          className="flex min-h-12 w-full shrink-0
                     items-center justify-between
                     gap-4 rounded-full bg-forest
                     py-2 pl-5 pr-2 text-sm
                     font-semibold text-white
                     hover:opacity-90
                     disabled:opacity-50 sm:w-auto"
        >
          <span className="flex-1 text-center">
            Create Event
          </span>

          <span className="flex size-9 shrink-0
                           items-center justify-center
                           rounded-full bg-lime
                           text-forest">
            <Plus size={20} aria-hidden="true" />
          </span>
        </button>
      </header>

      {/* Success feedback */}
      {confirmation && (
        <div
          role="status"
          className="mb-6 flex items-center gap-3
                     rounded-2xl border border-emerald/20
                     bg-white p-4 sm:p-5"
        >
          <div className="flex size-11 shrink-0
                          items-center justify-center
                          rounded-full bg-mint
                          text-emerald">
            <CheckCircle2 size={23} aria-hidden="true" />
          </div>

          <p className="min-w-0 flex-1 text-sm
                        font-semibold leading-relaxed
                        text-forest wrap-break-word">
            {confirmation}
          </p>

          <button
            type="button"
            onClick={() => setConfirmation('')}
            aria-label="Dismiss confirmation"
            className="flex size-11 shrink-0
                       items-center justify-center
                       rounded-full text-forest/60
                       hover:bg-mint"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>
      )}

      <section
        aria-label="Managed events"
        aria-busy={isLoading}
      >
        {isLoading ? (
          /* Loading state */
          <div
            role="status"
            className="flex min-h-60 flex-col
                       items-center justify-center
                       gap-3 rounded-3xl bg-white
                       p-8 text-forest/70"
          >
            <LoaderCircle
              size={28}
              className="animate-spin text-emerald"
              aria-hidden="true"
            />

            <p className="text-sm">
              Loading events...
            </p>
          </div>
        ) : error ? (
          /* Backend error state */
          <div
            role="alert"
            className="flex items-start gap-3
                       rounded-2xl border border-red-100
                       bg-red-50 p-5 text-sm text-red-700"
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
          /* Empty state */
          <div className="flex min-h-72 flex-col
                          items-center justify-center
                          rounded-3xl bg-white
                          px-6 py-12 text-center">
            <div className="mb-5 flex size-16
                            items-center justify-center
                            rounded-full bg-mint
                            text-emerald">
              <CalendarDays size={28} aria-hidden="true" />
            </div>

            <h2 className="font-serif text-2xl
                           font-semibold text-forest">
              No events yet
            </h2>

            <p className="mt-2 max-w-sm text-sm
                          leading-relaxed text-forest/60">
              Create your first event to make it
              available for ticket bookings.
            </p>
          </div>
        ) : (
          /* Responsive event grid */
          <>
            <div className="mb-5 flex flex-wrap
                            items-center justify-between
                            gap-3">
              <p className="text-sm font-medium text-forest/60">
                {events.length}{' '}
                {events.length === 1 ? 'event' : 'events'}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-5
                            sm:grid-cols-2 lg:grid-cols-3">
              {events.map((event) => (
                <AdminEventCard
                  key={event.id}
                  event={event}
                  onEdit={(event) =>
                    openModal('edit', event)
                  }
                  onDelete={(event) =>
                    openModal('delete', event)
                  }
                  onAddSeats={(event) =>
                    openModal('add-seats', event)
                  }
                />
              ))}
            </div>
          </>
        )}
      </section>

      {/* Create event */}
      {activeModal?.type === 'create' && (
        <EventFormModal
          onClose={closeModal}
          onSuccess={handleCreateSuccess}
        />
      )}

      {/* Edit event */}
      {activeModal?.type === 'edit' && (
        <EventFormModal
          key={activeModal.event.id}
          event={activeModal.event}
          onClose={closeModal}
          onSuccess={handleUpdateSuccess}
        />
      )}

      {/* Delete event */}
      {activeModal?.type === 'delete' && (
        <DeleteEventModal
          event={activeModal.event}
          onClose={closeModal}
          onSuccess={handleDeleteSuccess}
        />
      )}

      {/* Add seats */}
      {activeModal?.type === 'add-seats' && (
        <AddSeatsModal
          event={activeModal.event}
          onClose={closeModal}
          onSuccess={handleAddSeatsSuccess}
        />
      )}
    </main>
  );
}