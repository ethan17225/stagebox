import { useEffect, useId, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';

export interface ModalSheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  wide?: boolean;
  dismissible?: boolean;
  closeLabel?: string;
  children: ReactNode;
  footer?: ReactNode;
}

/**
 * Accessible native <dialog> modal adhering to Modern Web Guidance:
 * - showModal() for native top-layer, inert background, focus containment & Esc handling
 * - No redundant role="dialog", aria-modal, or body overflow lock
 * - closedby="any" with Safari pointer-position outside-click fallback
 */
export function ModalSheet({
  open,
  onClose,
  title,
  subtitle,
  wide = false,
  dismissible = true,
  closeLabel = 'Close dialog',
  children,
  footer,
}: ModalSheetProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const pressedOutsideRef = useRef(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open]);

  // Safari fallback for closedby="any" light dismiss
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || !dismissible) return;
    if ('closedBy' in HTMLDialogElement.prototype) return;

    const isOutside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return (
        e.clientX < r.left ||
        e.clientX > r.right ||
        e.clientY < r.top ||
        e.clientY > r.bottom
      );
    };

    const handleDown = (e: PointerEvent) => {
      pressedOutsideRef.current = isOutside(e);
    };
    const handleUp = (e: PointerEvent) => {
      if (pressedOutsideRef.current && isOutside(e)) {
        dialog.close();
      }
      pressedOutsideRef.current = false;
    };

    dialog.addEventListener('pointerdown', handleDown);
    dialog.addEventListener('pointerup', handleUp);
    return () => {
      dialog.removeEventListener('pointerdown', handleDown);
      dialog.removeEventListener('pointerup', handleUp);
    };
  }, [dismissible]);

  const handleClose = () => {
    const dialog = dialogRef.current;
    if (dialog) dialog.returnValue = '';
    onClose();
  };

  const handleCancel = (e: React.SyntheticEvent<HTMLDialogElement>) => {
    if (!dismissible) {
      e.preventDefault();
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      className={`stagebox-dialog ${wide ? 'stagebox-dialog-wide' : ''}`}
      onClose={handleClose}
      onCancel={handleCancel}
      {...({ closedby: dismissible ? 'any' : 'none' } as Record<string, string>)}
    >
      <div className="stagebox-dialog-surface tactile-card flex max-h-[88dvh] w-full flex-col overflow-hidden bg-[var(--stage-cream)]">
        <header className="flex shrink-0 items-start justify-between gap-4 border-b-[2.5px] border-[var(--ink-primary)] bg-[var(--surface-card)] px-5 py-4">
          <div className="min-w-0">
            <h1
              id={titleId}
              className="font-display text-2xl font-extrabold leading-tight tracking-tight text-[var(--ink-primary)]"
            >
              {title}
            </h1>
            {subtitle && (
              <p className="mt-1 text-sm font-medium text-[var(--ink-muted)]">
                {subtitle}
              </p>
            )}
          </div>
          {dismissible && (
            <button
              type="button"
              onClick={() => dialogRef.current?.close()}
              aria-label={closeLabel}
              className="tactile-btn tactile-btn-sm shrink-0 !min-h-[40px] !min-w-[40px] !p-0"
              style={{
                ['--btn-bg' as string]: 'var(--surface-muted)',
                ['--btn-fg' as string]: 'var(--ink-primary)',
                ['--btn-shadow' as string]: 'var(--ink-shadow)',
              }}
            >
              <X size={20} strokeWidth={2.75} aria-hidden="true" />
            </button>
          )}
        </header>

        <div className="stagebox-scroll relative min-h-0 flex-1 overflow-y-auto px-5 py-4">
          {children}
          <div
            aria-hidden="true"
            className="pointer-events-none sticky -mx-5 -mb-4 bottom-0 h-5 bg-gradient-to-t from-[var(--stage-cream)] to-transparent"
          />
        </div>

        {footer && (
          <footer className="shrink-0 border-t-[2.5px] border-[var(--ink-primary)] bg-[var(--surface-card)] px-5 py-3.5">
            {footer}
          </footer>
        )}
      </div>
    </dialog>
  );
}
