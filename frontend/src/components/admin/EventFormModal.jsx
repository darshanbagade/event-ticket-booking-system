import { useState } from 'react';

import AdminModal, { ModalActions } from './AdminModal';

import {
  createEvent,
  updateEvent,
} from '../../api/events';

const emptyForm = {
  eventCode: '',
  name: '',
  venue: '',
  category: '',
  date: '',
  price: '',
  availableSeats: '',
};

const inputClass =
  'w-full min-w-0 rounded-xl border border-forest/15 ' +
  'bg-white px-4 py-3 text-sm text-forest outline-none ' +
  'placeholder:text-forest/40 focus:border-emerald ' +
  'focus:ring-2 focus:ring-emerald/10 ' +
  'disabled:bg-mint disabled:opacity-60';

// Convert an ISO date to the browser's local datetime input.
function toLocalDateTime(value) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return '';
  }

  const localDate = new Date(
    date.getTime() - date.getTimezoneOffset() * 60000
  );

  return localDate.toISOString().slice(0, 16);
}

function getInitialForm(event) {
  if (!event) {
    return { ...emptyForm };
  }

  return {
    eventCode: event.eventCode,
    name: event.name,
    venue: event.venue,
    category: event.category,
    date: toLocalDateTime(event.date),
    price: String(event.price),
    availableSeats: String(event.availableSeats),
  };
}

// Validate the form before sending an API request.
function validateForm(form) {
  const errors = {};

  const requiredFields = {
    eventCode: 'Event code',
    name: 'Name',
    venue: 'Venue',
    category: 'Category',
  };

  for (const [key, label] of Object.entries(requiredFields)) {
    if (!form[key].trim()) {
      errors[key] = `${label} is required.`;
    }
  }

  if (!form.date) {
    errors.date = 'Date is required.';
  } else if (Number.isNaN(new Date(form.date).getTime())) {
    errors.date = 'Please enter a valid date.';
  } else if (new Date(form.date).getTime() <= Date.now()) {
    errors.date = 'Event date must be in the future';
  }

  const price = Number(form.price);

  if (form.price.trim() === '') {
    errors.price = 'Price is required.';
  } else if (!Number.isFinite(price) || price < 0) {
    errors.price = 'Price must be zero or greater.';
  }

  const seats = Number(form.availableSeats);

  if (form.availableSeats.trim() === '') {
    errors.availableSeats = 'Available seats is required.';
  } else if (!Number.isInteger(seats) || seats < 0) {
    errors.availableSeats =
      'Available seats must be a non-negative integer.';
  }

  return errors;
}

// Reusable labelled form field.
function FormField({
  label,
  name,
  error,
  ...props
}) {
  const inputId = `event-form-${name}`;

  return (
    <div className="min-w-0">
      <label
        htmlFor={inputId}
        className="mb-2 block text-sm
                   font-semibold text-forest"
      >
        {label}
      </label>

      <input
        id={inputId}
        name={name}
        className={inputClass}
        aria-invalid={Boolean(error)}
        aria-describedby={
          error ? `${inputId}-error` : undefined
        }
        required
        {...props}
      />

      {error && (
        <p
          id={`${inputId}-error`}
          className="mt-1.5 text-xs
                     leading-relaxed text-red-600"
        >
          {error}
        </p>
      )}
    </div>
  );
}

export default function EventFormModal({
  event = null,
  onClose,
  onSuccess,
}) {
  const isEditing = Boolean(event);

  const [form, setForm] = useState(
    () => getInitialForm(event)
  );

  const [errors, setErrors] = useState({});
  const [apiError, setApiError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  function handleChange(event) {
    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));

    setErrors((previous) => ({
      ...previous,
      [name]: '',
    }));

    setApiError('');
  }

  async function handleSubmit(submitEvent) {
    submitEvent.preventDefault();

    if (isSubmitting) return;

    setApiError('');

    const validationErrors = validateForm(form);

    setErrors(validationErrors);

    if (Object.keys(validationErrors).length > 0) {
      return;
    }

    // Match the backend event payload.
    const payload = {
      eventCode: form.eventCode.trim(),
      name: form.name.trim(),
      venue: form.venue.trim(),
      category: form.category.trim(),
      date: new Date(form.date).toISOString(),
      price: Number(form.price),
      availableSeats: Number(form.availableSeats),
    };

    setIsSubmitting(true);

    let savedEvent;

    try {
      savedEvent = isEditing
        ? await updateEvent(event.id, payload)
        : await createEvent(payload);
    } catch (error) {
      setApiError(error.message);
      setIsSubmitting(false);
      return;
    }

    setIsSubmitting(false);
    onSuccess(savedEvent);
  }

  function fieldProps(name) {
    return {
      name,
      value: form[name],
      onChange: handleChange,
      error: errors[name],
      disabled: isSubmitting,
    };
  }

  return (
    <AdminModal
      title={isEditing ? 'Edit event' : 'Create event'}
      description={
        isEditing
          ? 'Update the details of your event.'
          : 'Enter the details for a new SeatCraft event.'
      }
      onClose={onClose}
      isSubmitting={isSubmitting}
      error={apiError}
    >
      <form noValidate onSubmit={handleSubmit}>
        <div className="grid grid-cols-1 gap-4
                        sm:grid-cols-2">
          <FormField
            label="Event Code"
            placeholder="EVT003"
            {...fieldProps('eventCode')}
          />

          <FormField
            label="Category"
            placeholder="Technology"
            {...fieldProps('category')}
          />

          <div className="sm:col-span-2">
            <FormField
              label="Name"
              placeholder="Event name"
              {...fieldProps('name')}
            />
          </div>

          <div className="sm:col-span-2">
            <FormField
              label="Venue"
              placeholder="Event location"
              {...fieldProps('venue')}
            />
          </div>

          <div className="sm:col-span-2">
            <FormField
              label="Date"
              type="datetime-local"
              {...fieldProps('date')}
            />
          </div>

          <FormField
            label="Price"
            type="number"
            min="0"
            step="any"
            placeholder="499"
            {...fieldProps('price')}
          />

          <FormField
            label="Available Seats"
            type="number"
            min="0"
            step="1"
            placeholder="100"
            {...fieldProps('availableSeats')}
          />
        </div>

        <ModalActions
          onCancel={onClose}
          submitLabel={
            isEditing ? 'Save Changes' : 'Create Event'
          }
          loadingLabel={
            isEditing ? 'Saving changes...' : 'Creating event...'
          }
          isSubmitting={isSubmitting}
        />
      </form>
    </AdminModal>
  );
}