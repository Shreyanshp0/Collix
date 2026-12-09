import { X } from 'lucide-react';
import { useEffect, useId, useRef } from 'react';

const SIZE_CLASSES = {
  sm: 'max-w-sm',
  md: 'max-w-md',
  lg: 'max-w-2xl',
  xl: 'max-w-4xl',
};

function focusableElements(container) {
  if (!container) return [];
  return Array.from(
    container.querySelectorAll(
      'a[href], button:not([disabled]), textarea, input, select, [tabindex]:not([tabindex="-1"])',
    ),
  ).filter((el) => !el.hasAttribute('disabled'));
}

function Modal({
  size = 'lg',
  sectionLabel = '',
  title = '',
  subtitle = '',
  isOpen = false,
  onClose = () => {},
  children,
  footer,
}) {
  const containerRef = useRef(null);
  const titleId = useId();
  const subtitleId = useId();

  useEffect(() => {
    if (!isOpen) return undefined;

    const prevActive = document.activeElement;

    const container = containerRef.current;
    const els = focusableElements(container);
    if (els.length) els[0].focus(); else container?.focus();

    const handleKey = (e) => {
      if (e.key === 'Escape') {
        onClose();
      }
      if (e.key === 'Tab') {
        const focusables = focusableElements(container);
        if (focusables.length === 0) {
          e.preventDefault();
          return;
        }
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener('keydown', handleKey);

    return () => {
      document.removeEventListener('keydown', handleKey);
      try {
        prevActive?.focus?.();
      } catch (err) {
        void err; // ignore focus restore errors
      }
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-black/45 transition-opacity" onClick={onClose} />

      <div
        ref={containerRef}
        role="dialog"
        aria-modal="true"
        tabIndex={-1}
        aria-labelledby={title ? titleId : undefined}
        aria-describedby={subtitle ? subtitleId : undefined}
        className={`relative mx-3 max-h-[calc(100dvh-24px)] w-full ${SIZE_CLASSES[size] || SIZE_CLASSES.lg} overflow-hidden rounded-xl border border-border bg-surface p-0 shadow-xl transition-all duration-180 ease-out sm:mx-6`}
      >
        <div className="flex flex-col h-full">
          <div className="flex items-start justify-between gap-4 border-b border-border px-4 py-4 sm:px-6">
            <div>
              {sectionLabel && <p className="section-label text-accent">{sectionLabel}</p>}
              {title && <h2 id={titleId} className="mt-1 font-serif text-xl font-medium tracking-[-0.025em] text-primaryText sm:text-2xl">{title}</h2>}
              {subtitle && <p id={subtitleId} className="mt-1.5 text-sm leading-6 text-secondaryText">{subtitle}</p>}
            </div>

            <div className="ml-4 flex-shrink-0">
              <button type="button" className="quiet-button h-9 w-9 p-0" onClick={onClose} aria-label="Close dialog">
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="min-h-0 overflow-y-auto px-4 py-4 sm:px-6">{children}</div>

          {footer && (
            <div className="border-t border-border px-4 py-3 sm:px-6">{footer}</div>
          )}
        </div>
      </div>
    </div>
  );
}

export default Modal;
