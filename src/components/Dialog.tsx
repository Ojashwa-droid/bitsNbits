import { useEffect, useRef, type ReactNode } from 'react';

interface DialogProps {
  open: boolean;
  title: string;
  description: string;
  onClose: () => void;
  actions: ReactNode;
  initialFocusId?: string;
}

export function Dialog({ open, title, description, onClose, actions, initialFocusId }: DialogProps) {
  const panelRef = useRef<HTMLDivElement | null>(null);
  const lastFocusedRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;
    lastFocusedRef.current = document.activeElement as HTMLElement | null;
    const previousBodyOverflow = document.body.style.overflow;
    const previousRootOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';

    const timer = window.setTimeout(() => {
      const target = initialFocusId
        ? document.getElementById(initialFocusId)
        : panelRef.current?.querySelector<HTMLElement>('button, a[href]');
      (target || panelRef.current)?.focus();
    }, 0);

    const getFocusable = () => Array.from(
      panelRef.current?.querySelectorAll<HTMLElement>(
        'button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [contenteditable="true"], [tabindex]:not([tabindex="-1"])',
      ) ?? [],
    ).filter((element) => !element.hasAttribute('hidden') && element.getAttribute('aria-hidden') !== 'true');

    const handleKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        ev.preventDefault();
        onClose();
        return;
      }
      if (ev.key === 'Tab' && panelRef.current) {
        const focusables = getFocusable();
        if (focusables.length === 0) {
          ev.preventDefault();
          panelRef.current.focus();
          return;
        }
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (ev.shiftKey && (document.activeElement === first || !panelRef.current.contains(document.activeElement))) {
          ev.preventDefault();
          last.focus();
        } else if (!ev.shiftKey && (document.activeElement === last || !panelRef.current.contains(document.activeElement))) {
          ev.preventDefault();
          first.focus();
        }
      }
    };

    const containFocus = (ev: FocusEvent) => {
      if (panelRef.current && !panelRef.current.contains(ev.target as Node)) {
        (getFocusable()[0] || panelRef.current).focus();
      }
    };

    document.addEventListener('keydown', handleKey);
    document.addEventListener('focusin', containFocus);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('keydown', handleKey);
      document.removeEventListener('focusin', containFocus);
      document.body.style.overflow = previousBodyOverflow;
      document.documentElement.style.overflow = previousRootOverflow;
      if (lastFocusedRef.current && document.body.contains(lastFocusedRef.current)) {
        lastFocusedRef.current.focus();
      }
    };
  }, [open, onClose, initialFocusId]);

  if (!open) return null;

  return (
    <div
      className="dialog-backdrop"
    >
      <div
        className="dialog-panel"
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="bitsnbits-dialog-title"
        aria-describedby="bitsnbits-dialog-desc"
        tabIndex={-1}
      >
        <h2 className="dialog-title" id="bitsnbits-dialog-title">
          {title}
        </h2>
        <p className="dialog-copy" id="bitsnbits-dialog-desc">
          {description}
        </p>
        <div className="dialog-actions">{actions}</div>
      </div>
    </div>
  );
}
