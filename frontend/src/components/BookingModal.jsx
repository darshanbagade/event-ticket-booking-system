import { useEffect, useRef, useState } from 'react';
import {
  X,
  Minus,
  Plus,
  Ticket,
  MapPin,
  CalendarDays,
  ArrowUpRight,
  AlertCircle,
  LoaderCircle,
} from 'lucide-react';

import { bookEventTickets } from '../api/bookings';

const priceFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

const dateFormatter = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
  hour12: true,
});

export default function BookingModal({
  event,
  onClose,
  onSuccess,
}) {
  const dialogRef = useRef(null);

  const [quantity, setQuantity] = useState('1');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const tickets = Number(quantity);

  const isValidQuantity =
    Number.isInteger(tickets) &&
    tickets >= 1 &&
    tickets <= event.availableSeats;

  const totalPrice = isValidQuantity
    ? event.price * tickets
    : 0;

  // Open the native dialog and prevent background scrolling.
  useEffect(() => {
    const dialog = dialogRef.current;
    const previousOverflow = document.body.style.overflow;

    if (typeof dialog.showModal === 'function') {
      dialog.showModal();
    } else {
      // Fallback for environments without native dialog support.
      dialog.setAttribute('open', '');
    }

    document.body.style.overflow = 'hidden';

    return () => {
      document.body.style.overflow = previousOverflow;

      if (typeof dialog.close === 'function') {
        dialog.close();
      } else {
        dialog.removeAttribute('open');
      }
    };
  }, []);

  function handleQuantityChange(event) {
    setQuantity(event.target.value);
    setError('');
  }

  function decreaseQuantity() {
    const current = Number.isInteger(tickets) ? tickets : 1;

    setQuantity(String(Math.max(1, current - 1)));
    setError('');
  }

  function increaseQuantity() {
    const current =
      Number.isInteger(tickets) && tickets >= 1
        ? tickets
        : 0;

    setQuantity(
      String(Math.min(event.availableSeats, current + 1))
    );

    setError('');
  }

  function handleClose() {
    if (!isSubmitting) {
      onClose();
    }
  }

  function handleCancel(event) {
    event.preventDefault();
    handleClose();
  }

  async function handleSubmit(submitEvent) {
    submitEvent.preventDefault();

    if (isSubmitting) return;

    setError('');

    // Validate quantity before calling the backend.
    if (!Number.isInteger(tickets) || tickets < 1) {
      setError('Please enter a valid ticket quantity.');
      return;
    }

    if (tickets > event.availableSeats) {
      setError(
        `Only ${event.availableSeats} seats are available.`
      );
      return;
    }

    if (new Date(event.date).getTime() <= Date.now()) {
      setError('This event has already started.');
      return;
    }

    setIsSubmitting(true);

    let booking;

    try {
      booking = await bookEventTickets(event.id, tickets);
    } catch (error) {
      setError(error.message);
      setIsSubmitting(false);
      return;
    }

    setIsSubmitting(false);
    onSuccess(booking);
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="booking-modal-title"
      onCancel={handleCancel}
      className="fixed inset-0 m-auto
                 max-h-[calc(100dvh-2rem)]
                 w-[calc(100%-2rem)] max-w-md
                 overflow-y-auto rounded-3xl
                 bg-white p-0 text-forest shadow-xl
                 backdrop:bg-forest/40
                 backdrop:backdrop-blur-sm"
    >
      <div className="p-5 sm:p-7">
        {/* Modal header */}
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="mb-4 flex size-11 items-center
                            justify-center rounded-2xl
                            bg-mint text-forest">
              <Ticket size={23} aria-hidden="true" />
            </div>

            <h2
              id="booking-modal-title"
              className="font-serif text-3xl font-semibold
                         tracking-tight text-forest"
            >
              Book your tickets
            </h2>

            <p className="mt-2 text-sm leading-relaxed
                          text-forest/65">
              Choose how many tickets you need.
            </p>
          </div>

          <button
            type="button"
            onClick={handleClose}
            disabled={isSubmitting}
            aria-label="Close booking"
            className="flex size-11 shrink-0 items-center
                       justify-center rounded-full bg-mint
                       text-forest transition-colors
                       hover:bg-forest/10 disabled:opacity-50"
          >
            <X size={20} aria-hidden="true" />
          </button>
        </div>

        {/* Selected event details */}
        <div className="mt-6 rounded-2xl bg-mint p-4">
          <div className="flex flex-wrap items-center
                          justify-between gap-2">
            <span className="text-xs font-semibold text-emerald">
              {event.category}
            </span>

            <span className="text-xs text-forest/50">
              {event.eventCode}
            </span>
          </div>

          <h3 className="mt-2 font-serif text-xl font-semibold
                         wrap-break-word">
            {event.name}
          </h3>

          <div className="mt-3 space-y-2 text-sm text-forest/70">
            <div className="flex items-start gap-2">
              <MapPin
                size={16}
                className="mt-0.5 shrink-0 text-emerald"
                aria-hidden="true"
              />

              <span className="min-w-0 wrap-break-word">
                {event.venue}
              </span>
            </div>

            <div className="flex items-start gap-2">
              <CalendarDays
                size={16}
                className="mt-0.5 shrink-0 text-emerald"
                aria-hidden="true"
              />

              <time dateTime={event.date}>
                {dateFormatter.format(new Date(event.date))}
              </time>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center
                          justify-between gap-2
                          border-t border-forest/10 pt-3">
            <span className="text-sm text-forest/65">
              Price per ticket
            </span>

            <span className="font-bold text-forest">
              {priceFormatter.format(event.price)}
            </span>
          </div>
        </div>

        {/* Validation and backend errors */}
        {error && (
          <div
            id="booking-error"
            role="alert"
            className="mt-5 flex items-start gap-2 rounded-xl
                       bg-red-50 p-3 text-sm text-red-700"
          >
            <AlertCircle
              size={18}
              className="shrink-0"
              aria-hidden="true"
            />

            <span className="min-w-0 wrap-break-word">
              {error}
            </span>
          </div>
        )}

        <form
          noValidate
          onSubmit={handleSubmit}
          className="mt-6"
        >
          {/* Ticket quantity */}
          <div className="flex flex-wrap items-center
                          justify-between gap-4">
            <div>
              <label
                htmlFor="booking-tickets"
                className="block text-sm font-semibold"
              >
                Tickets
              </label>

              <p
                id="booking-availability"
                className="mt-1 text-xs font-medium text-emerald"
              >
                {event.availableSeats} seats available
              </p>
            </div>

            <div className="flex max-w-full items-center gap-2
                            rounded-full border border-forest/15
                            p-1">
              <button
                type="button"
                onClick={decreaseQuantity}
                disabled={isSubmitting || tickets <= 1}
                aria-label="Decrease tickets"
                className="flex size-11 shrink-0 items-center
                           justify-center rounded-full bg-mint
                           hover:bg-forest/10 disabled:opacity-40"
              >
                <Minus size={18} aria-hidden="true" />
              </button>

              <input
                id="booking-tickets"
                name="tickets"
                type="number"
                inputMode="numeric"
                min="1"
                max={event.availableSeats}
                step="1"
                value={quantity}
                onChange={handleQuantityChange}
                disabled={isSubmitting}
                aria-invalid={!isValidQuantity}
                aria-describedby={
                  error
                    ? 'booking-availability booking-error'
                    : 'booking-availability'
                }
                className="w-16 min-w-0 rounded-lg bg-transparent
                           py-2 text-center font-bold text-forest
                           outline-none focus:ring-2
                           focus:ring-emerald/30
                           [appearance:textfield]
                           [&::-webkit-inner-spin-button]:appearance-none
                           [&::-webkit-outer-spin-button]:appearance-none"
                required
              />

              <button
                type="button"
                onClick={increaseQuantity}
                disabled={
                  isSubmitting ||
                  tickets >= event.availableSeats
                }
                aria-label="Increase tickets"
                className="flex size-11 shrink-0 items-center
                           justify-center rounded-full bg-lime
                           hover:bg-lime/70 disabled:opacity-40"
              >
                <Plus size={18} aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Live total price */}
          <div
            aria-live="polite"
            className="mt-6 flex flex-wrap items-center
                       justify-between gap-3
                       border-t border-forest/10 pt-5"
          >
            <div>
              <p className="text-sm font-semibold">
                Total price
              </p>

              <p className="mt-1 text-xs text-forest/50">
                {isValidQuantity
                  ? `${tickets} ${tickets === 1 ? 'ticket' : 'tickets'}`
                  : 'Enter a valid quantity'}
              </p>
            </div>

            <p className="text-3xl font-bold tracking-tight">
              {priceFormatter.format(totalPrice)}
            </p>
          </div>

          {/* Submit booking */}
          <button
            type="submit"
            disabled={isSubmitting || !isValidQuantity}
            className="mt-6 flex min-h-12 w-full items-center
                       justify-between gap-3 rounded-full
                       bg-forest py-2 pl-5 pr-2
                       text-sm font-semibold text-white
                       transition-opacity hover:opacity-90
                       disabled:opacity-50"
          >
            <span className="flex-1 text-center">
              {isSubmitting
                ? 'Confirming booking...'
                : 'Confirm Booking'}
            </span>

            <span className="flex size-9 shrink-0 items-center
                             justify-center rounded-full
                             bg-lime text-forest">
              {isSubmitting ? (
                <LoaderCircle
                  size={19}
                  className="animate-spin"
                  aria-hidden="true"
                />
              ) : (
                <ArrowUpRight
                  size={19}
                  aria-hidden="true"
                />
              )}
            </span>
          </button>
        </form>
      </div>
    </dialog>
  );
}