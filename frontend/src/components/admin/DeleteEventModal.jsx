import { useState } from 'react';
import { Trash2 } from 'lucide-react';

import AdminModal, { ModalActions } from './AdminModal';
import { deleteEvent } from '../../api/events';

export default function DeleteEventModal({
  event,
  onClose,
  onSuccess,
}) {
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(submitEvent) {
    submitEvent.preventDefault();

    if (isSubmitting) return;

    setError('');
    setIsSubmitting(true);

    try {
      await deleteEvent(event.id);
    } catch (error) {
      setError(error.message);
      setIsSubmitting(false);
      return;
    }

    setIsSubmitting(false);

    // Remove the event only after successful deletion.
    onSuccess(event.id);
  }

  return (
    <AdminModal
      title="Delete event"
      description="Review your selection before continuing."
      onClose={onClose}
      isSubmitting={isSubmitting}
      error={error}
    >
      <form onSubmit={handleSubmit}>
        <div className="flex items-start gap-4
                        rounded-2xl bg-red-50 p-4">
          <div className="flex size-11 shrink-0
                          items-center justify-center
                          rounded-full bg-white
                          text-red-600">
            <Trash2 size={21} aria-hidden="true" />
          </div>

          <div className="min-w-0">
            <p className="text-xs font-medium text-red-600">
              Selected event
            </p>

            <p className="mt-1 font-semibold
                          text-forest wrap-break-word">
              {event.name}
            </p>

            <p className="mt-1 text-xs text-forest/60">
              {event.eventCode}
            </p>
          </div>
        </div>

        <p className="mt-4 text-sm leading-relaxed
                      text-forest/70">
          Are you sure you want to delete this event?
          This action cannot be undone.
        </p>

        <ModalActions
          onCancel={onClose}
          submitLabel="Confirm Delete"
          loadingLabel="Deleting..."
          isSubmitting={isSubmitting}
          destructive
        />
      </form>
    </AdminModal>
  );
}