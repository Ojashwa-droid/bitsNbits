import { useRef, type KeyboardEvent } from 'react';

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  count?: number;
  disabled?: boolean;
}

interface SegmentedControlProps<T extends string> {
  options: Array<SegmentedOption<T>>;
  value: T;
  onChange: (value: T) => void;
  mode?: 'radio' | 'toggle';
  labelledBy?: string;
  ariaLabel?: string;
  className?: string;
  disabled?: boolean;
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  mode = 'radio',
  labelledBy,
  ariaLabel,
  className = '',
  disabled = false,
}: SegmentedControlProps<T>) {
  const groupRef = useRef<HTMLDivElement | null>(null);

  const handleKeyDown = (ev: KeyboardEvent<HTMLDivElement>) => {
    const key = ev.key;
    if (key !== 'ArrowRight' && key !== 'ArrowLeft' && key !== 'ArrowDown' && key !== 'ArrowUp') {
      return;
    }
    const container = groupRef.current;
    if (!container) return;
    const btns = Array.from(container.querySelectorAll<HTMLButtonElement>('.seg-btn:not(:disabled)'));
    if (btns.length < 2) return;
    const currentIdx = btns.indexOf(document.activeElement as HTMLButtonElement);
    if (currentIdx === -1) return;
    ev.preventDefault();
    const delta = key === 'ArrowRight' || key === 'ArrowDown' ? 1 : -1;
    const nextIdx = (currentIdx + delta + btns.length) % btns.length;
    btns[nextIdx].focus();
    btns[nextIdx].click();
  };

  return (
    <div
      ref={groupRef}
      className={['segmented', className].filter(Boolean).join(' ')}
      role={mode === 'radio' ? 'radiogroup' : 'group'}
      aria-labelledby={labelledBy}
      aria-label={ariaLabel}
      onKeyDown={handleKeyDown}
    >
      {options.map((opt) => {
        const isActive = opt.value === value;
        const isDisabled = disabled || opt.disabled;
        return (
          <button
            key={opt.value}
            type="button"
            className="seg-btn"
            role={mode === 'radio' ? 'radio' : undefined}
            aria-checked={mode === 'radio' ? isActive : undefined}
            aria-pressed={mode === 'toggle' ? isActive : undefined}
            disabled={isDisabled}
            onClick={() => {
              if (!isDisabled) onChange(opt.value);
            }}
          >
            {opt.label}
            {typeof opt.count === 'number' && <span className="seg-count">{opt.count}</span>}
          </button>
        );
      })}
    </div>
  );
}
