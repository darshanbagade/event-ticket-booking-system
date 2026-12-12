import { useEffect, useId, useRef } from 'react';

import {
  X,
  AlertCircle,
  LoaderCircle,
  ArrowUpRight,
} from 'lucide-react';

export default function AdminModal({
  title,
  description,
  children,
  onClose,
  isSubmitting = false,
  error = '',
}) {
  const dialogRef = useRef(null);
  const titleId = useId();

  // Open the dialog and prevent background scrolling.
  useEffect(() => {
    const dialog = dialogRef.current;
    const previousOverflow = document.body.style.overflow;

    if (typeof dialog.showModal === 'function') {
      dialog.showModal();
    } else {
      // Fallback for jsdom and older environments.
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

  function handleClose() {
    if (!isSubmitting) {
      onClose();
    }
  }

  function handleCancel(event) {
    event.preventDefault();
    handleClose();
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onCancel={handleCancel}
      className="fixed inset-0 m-auto
                 w-[calc(100%-2rem)] max-w-xl
                 max-h-[calc(100dvh-2rem)]
                 overflow-y-auto rounded-3xl
                 bg-white p-0 text-forest shadow-xl
                 backdrop:bg-forest/40
                 backdrop:backdrop-blur-sm"
    >
      <div className="p-5 sm:p-7">
        <header className="flex items-start
                           justify-between gap-4">
          <div className="min-w-0">
            <h2
              id={titleId}
              className="font-serif text-2xl
                         font-semibold tracking-tight
                         wrap-break-word sm:text-3xl"
            >
              {title}
            </h2>

            {description && (
              <p className="mt-2 text-sm leading-relaxed
                            text-forest/65">
                {description}
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={handleClose}
            disabled={isSubmitting}
            aria-label="Close dialog"
            className="flex size-11 shrink-0 items-center
                       justify-center rounded-full bg-mint
                       hover:bg-forest/10
                       disabled:opacity-50"
          >
            <X size={20} aria-hidden="true" />
          </button>
        </header>

        {error && (
          <div
            role="alert"
            className="mt-5 flex items-start gap-3
                       rounded-xl bg-red-50
                       p-4 text-sm text-red-700"
          >
            <AlertCircle
              size={19}
              className="shrink-0"
              aria-hidden="true"
            />

            <p className="min-w-0 leading-relaxed
                          wrap-break-word">
              {error}
            </p>
          </div>
        )}

        <div className="mt-6">
          {children}
        </div>
      </div>
    </dialog>
  );
}

// Shared action buttons for admin forms.
export function ModalActions({
  onCancel,
  submitLabel,
  loadingLabel = 'Saving...',
  isSubmitting = false,
  isDisabled = false,
  destructive = false,
}) {
  return (
    <div className="mt-6 flex flex-col-reverse gap-3
                    border-t border-forest/10 pt-5
                    sm:flex-row sm:justify-end">
      <button
        type="button"
        onClick={onCancel}
        disabled={isSubmitting}
        className="min-h-12 rounded-full
                   border border-forest/15
                   px-6 py-3 text-sm font-semibold
                   text-forest hover:bg-mint
                   disabled:opacity-50"
      >
        Cancel
      </button>

      <button
        type="submit"
        disabled={isSubmitting || isDisabled}
        className={`flex min-h-12 items-center
                    justify-between gap-3 rounded-full
                    py-2 pl-5 pr-2 text-sm
                    font-semibold text-white
                    hover:opacity-90 disabled:opacity-50 ${
          destructive ? 'bg-red-600' : 'bg-forest'
        }`}
      >
        <span className="flex-1 text-center">
          {isSubmitting ? loadingLabel : submitLabel}
        </span>

        <span
          className={`flex size-9 shrink-0 items-center
                      justify-center rounded-full ${
            destructive
              ? 'bg-white/20 text-white'
              : 'bg-lime text-forest'
          }`}
        >
          {isSubmitting ? (
            <LoaderCircle
              size={18}
              className="animate-spin"
              aria-hidden="true"
            />
          ) : (
            <ArrowUpRight
              size={18}
              aria-hidden="true"
            />
          )}
        </span>
      </button>
    </div>
  );
}