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

    const timer = window.setTimeout(() => {
      const target = initialFocusId
        ? document.getElementById(initialFocusId)
        : panelRef.current?.querySelector<HTMLElement>('button, a[href]');
      target?.focus();
    }, 0);

    const handleKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        ev.preventDefault();
        onClose();
        return;
      }
      if (ev.key === 'Tab' && panelRef.current) {
        const focusables = Array.from(
          panelRef.current.querySelectorAll<HTMLElement>('button:not(:disabled), a[href], [tabindex]:not([tabindex="-1"])'),
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (ev.shiftKey && document.activeElement === first) {
          ev.preventDefault();
          last.focus();
        } else if (!ev.shiftKey && document.activeElement === last) {
          ev.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener('keydown', handleKey);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('keydown', handleKey);
      if (lastFocusedRef.current && document.body.contains(lastFocusedRef.current)) {
        lastFocusedRef.current.focus();
      }
    };
  }, [open, onClose, initialFocusId]);

  if (!open) return null;

  return (
    <div
      className="dialog-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="bitsnbits-dialog-title"
      aria-describedby="bitsnbits-dialog-desc"
      onClick={(ev) => {
        if (ev.target === ev.currentTarget) onClose();
      }}
    >
      <div className="dialog-panel" ref={panelRef}>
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
