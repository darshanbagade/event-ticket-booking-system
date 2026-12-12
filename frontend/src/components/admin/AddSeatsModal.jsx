import { useState } from 'react';

import {
  Users,
  Minus,
  Plus,
  ArrowDown,
} from 'lucide-react';

import AdminModal, { ModalActions } from './AdminModal';
import { addEventSeats } from '../../api/events';

export default function AddSeatsModal({
  event,
  onClose,
  onSuccess,
}) {
  const [quantity, setQuantity] = useState('1');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const seats = Number(quantity);

  const isValidQuantity =
    quantity.trim() !== '' &&
    Number.isInteger(seats) &&
    seats > 0;

  function updateQuantity(value) {
    setQuantity(value);
    setError('');
  }

  function decreaseQuantity() {
    const current = isValidQuantity ? seats : 1;

    updateQuantity(
      String(Math.max(1, current - 1))
    );
  }

  function increaseQuantity() {
    const current = isValidQuantity ? seats : 0;

    updateQuantity(String(current + 1));
  }

  async function handleSubmit(submitEvent) {
    submitEvent.preventDefault();

    if (isSubmitting) return;

    setError('');

    // Only positive integer quantities are accepted.
    if (!isValidQuantity) {
      setError('Seats must be a positive integer.');
      return;
    }

    setIsSubmitting(true);

    let updatedEvent;

    try {
      updatedEvent = await addEventSeats(event.id, seats);
    } catch (error) {
      setError(error.message);
      setIsSubmitting(false);
      return;
    }

    setIsSubmitting(false);
    onSuccess(updatedEvent);
  }

  return (
    <AdminModal
      title="Add seats"
      description="Increase the available seats for this event."
      onClose={onClose}
      isSubmitting={isSubmitting}
      error={error}
    >
      <form noValidate onSubmit={handleSubmit}>
        {/* Selected event */}
        <div className="rounded-2xl bg-mint p-4">
          <p className="text-xs font-medium text-emerald">
            {event.eventCode}
          </p>

          <h3 className="mt-2 font-serif text-xl
                         font-semibold wrap-break-word">
            {event.name}
          </h3>

          <div className="mt-3 flex items-center
                          gap-2 text-sm text-forest/70">
            <Users
              size={17}
              className="shrink-0 text-emerald"
              aria-hidden="true"
            />

            <span>
              Current availability: {event.availableSeats}
            </span>
          </div>
        </div>

        {/* Seat quantity controls */}
        <div className="mt-6 flex flex-wrap
                        items-center justify-between gap-4">
          <div>
            <label
              htmlFor="additional-seats"
              className="block text-sm font-semibold"
            >
              Seats
            </label>

            <p className="mt-1 text-xs text-forest/60">
              Number of seats to add
            </p>
          </div>

          <div className="flex max-w-full items-center
                          gap-2 rounded-full
                          border border-forest/15 p-1">
            <button
              type="button"
              onClick={decreaseQuantity}
              disabled={isSubmitting || seats <= 1}
              aria-label="Decrease seats"
              className="flex size-11 shrink-0
                         items-center justify-center
                         rounded-full bg-mint
                         hover:bg-forest/10
                         disabled:opacity-40"
            >
              <Minus size={18} aria-hidden="true" />
            </button>

            <input
              id="additional-seats"
              name="seats"
              type="number"
              inputMode="numeric"
              min="1"
              step="1"
              required
              value={quantity}
              onChange={(event) =>
                updateQuantity(event.target.value)
              }
              disabled={isSubmitting}
              aria-invalid={!isValidQuantity}
              className="w-16 min-w-0 rounded-lg
                         bg-transparent py-2 text-center
                         font-bold text-forest
                         outline-none focus:ring-2
                         focus:ring-emerald/30
                         [appearance:textfield]
                         [&::-webkit-inner-spin-button]:appearance-none
                         [&::-webkit-outer-spin-button]:appearance-none"
            />

            <button
              type="button"
              onClick={increaseQuantity}
              disabled={isSubmitting}
              aria-label="Increase seats"
              className="flex size-11 shrink-0
                         items-center justify-center
                         rounded-full bg-lime
                         hover:bg-lime/70
                         disabled:opacity-40"
            >
              <Plus size={18} aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Preview the new availability */}
        <div
          aria-live="polite"
          className="mt-6 rounded-2xl
                     border border-forest/10 p-4"
        >
          <div className="flex flex-wrap items-center
                          justify-between gap-2">
            <span className="text-sm text-forest/60">
              Current seats
            </span>

            <span className="font-semibold">
              {event.availableSeats}
            </span>
          </div>

          <div className="mt-3 flex flex-wrap items-center
                          justify-between gap-2">
            <span className="text-sm text-forest/60">
              Additional seats
            </span>

            <span className="font-semibold text-emerald">
              +{isValidQuantity ? seats : 0}
            </span>
          </div>

          <div className="my-4 flex items-center
                          justify-center gap-3">
            <div className="h-px flex-1 bg-forest/10" />

            <ArrowDown
              size={16}
              className="text-emerald"
              aria-hidden="true"
            />

            <div className="h-px flex-1 bg-forest/10" />
          </div>

          <div className="flex flex-wrap items-center
                          justify-between gap-3">
            <span className="text-sm font-semibold">
              New availability
            </span>

            <span className="text-2xl font-bold text-emerald">
              {event.availableSeats +
                (isValidQuantity ? seats : 0)}
            </span>
          </div>
        </div>

        <ModalActions
          onCancel={onClose}
          submitLabel="Add Seats"
          loadingLabel="Adding seats..."
          isSubmitting={isSubmitting}
          isDisabled={!isValidQuantity}
        />
      </form>
    </AdminModal>
  );
}