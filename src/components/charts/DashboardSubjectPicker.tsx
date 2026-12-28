import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import type { SubjectBarItem } from '../../types';

export function DashboardSubjectPicker({
  value,
  subjects,
  onChange,
}: {
  value: string;
  subjects: SubjectBarItem[];
  onChange: (value: string) => void;
}) {
  const id = `dashboard-subject-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const closeTimerRef = useRef<number | null>(null);
  const [menuPhase, setMenuPhase] = useState<'closed' | 'open' | 'closing'>('closed');
  const [focusIndex, setFocusIndex] = useState(0);
  const [typeahead, setTypeahead] = useState('');
  const options = [{ value: 'ALL', label: 'Overall', hasData: true }, ...subjects.map((item) => ({
    value: item.code,
    label: item.name,
    hasData: item.questionCount > 0,
  }))];
  const selectedIndex = Math.max(0, options.findIndex((option) => option.value === value));
  const open = menuPhase === 'open';
  const selectedLabelLength = options[selectedIndex].label.length;

  useEffect(() => {
    if (!open) return;
    const focusedOption = optionRefs.current[focusIndex];
    focusedOption?.focus();
    focusedOption?.scrollIntoView({ block: 'nearest' });
  }, [open, focusIndex]);

  useEffect(() => () => {
    if (closeTimerRef.current !== null) window.clearTimeout(closeTimerRef.current);
  }, []);

  useLayoutEffect(() => {
    if (menuPhase === 'closed') return;
    const placeMenu = () => {
      const menu = menuRef.current;
      const triggerBounds = triggerRef.current?.getBoundingClientRect();
      const contentBounds = rootRef.current?.closest('.dashboard-page')?.getBoundingClientRect();
      if (!menu || !triggerBounds || !contentBounds) return;

      menu.style.maxWidth = `${Math.max(0, Math.min(window.innerWidth - 24, contentBounds.width))}px`;
      const menuWidth = menu.offsetWidth;
      const desiredLeft = triggerBounds.right - menuWidth;
      const clampedLeft = Math.max(contentBounds.left, Math.min(desiredLeft, contentBounds.right - menuWidth));
      menu.style.left = `${clampedLeft}px`;
      menu.style.right = 'auto';
      menu.style.top = '0px';
      menu.style.bottom = 'auto';

      const spaceAbove = triggerBounds.top - 12;
      const spaceBelow = window.innerHeight - triggerBounds.bottom - 12;
      const naturalHeight = menu.scrollHeight;
      const shouldOpenUp = spaceBelow < naturalHeight && spaceAbove > spaceBelow;
      const availableSpace = Math.max(0, Math.min(360, shouldOpenUp ? spaceAbove : spaceBelow));
      menu.style.maxHeight = `${availableSpace}px`;
      menu.style.top = `${shouldOpenUp ? triggerBounds.top - Math.min(naturalHeight, availableSpace) - 6 : triggerBounds.bottom + 6}px`;
      menu.dataset.vertical = shouldOpenUp ? 'up' : 'down';
    };
    placeMenu();
    const resizeObserver = new ResizeObserver(placeMenu);
    const trigger = triggerRef.current;
    const content = rootRef.current?.closest('.dashboard-page');
    if (trigger) resizeObserver.observe(trigger);
    if (content) resizeObserver.observe(content);
    window.addEventListener('resize', placeMenu);
    window.addEventListener('scroll', placeMenu, true);
    return () => {
      resizeObserver.disconnect();
      window.removeEventListener('resize', placeMenu);
      window.removeEventListener('scroll', placeMenu, true);
    };
  }, [menuPhase, options.length, value]);

  useEffect(() => {
    if (!open) return;
    const handleOutsidePointer = (event: PointerEvent) => {
      if (event.target instanceof Node && !rootRef.current?.contains(event.target)) closeMenu();
    };
    document.addEventListener('pointerdown', handleOutsidePointer);
    return () => document.removeEventListener('pointerdown', handleOutsidePointer);
  }, [open]);

  const openAt = (index: number) => {
    if (closeTimerRef.current !== null) window.clearTimeout(closeTimerRef.current);
    setFocusIndex(index);
    setMenuPhase('open');
  };

  const closeMenu = () => {
    if (closeTimerRef.current !== null) window.clearTimeout(closeTimerRef.current);
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setMenuPhase('closed');
      return;
    }
    setMenuPhase('closing');
    closeTimerRef.current = window.setTimeout(() => setMenuPhase('closed'), 120);
  };

  const choose = (index: number) => {
    onChange(options[index].value);
    closeMenu();
    triggerRef.current?.focus();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!open) {
      if (event.target === triggerRef.current && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
        event.preventDefault();
        openAt(selectedIndex);
      }
      return;
    }
    if (event.key === 'Escape') {
      event.preventDefault();
      closeMenu();
      triggerRef.current?.focus();
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const direction = event.key === 'ArrowDown' ? 1 : -1;
      const next = (focusIndex + direction + options.length) % options.length;
      setFocusIndex(next);
    } else if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault();
      setFocusIndex(event.key === 'Home' ? 0 : options.length - 1);
    } else if (event.key === 'Tab') {
      closeMenu();
    } else if (event.key.length === 1 && /\S/.test(event.key)) {
      const nextSearch = `${typeahead}${event.key}`.toLocaleLowerCase();
      setTypeahead(nextSearch);
      const next = options.findIndex((option) => option.label.toLocaleLowerCase().startsWith(nextSearch));
      if (next >= 0) setFocusIndex(next);
      window.setTimeout(() => setTypeahead(''), 650);
    }
  };

  return (
    <div className="dashboard-subject-picker" ref={rootRef} onKeyDown={onKeyDown}>
      <button
        ref={triggerRef}
        id={`${id}-trigger`}
        type="button"
        className="dashboard-subject-trigger"
        style={{ '--subject-trigger-ch': `${selectedLabelLength + 2}ch` } as CSSProperties}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={`${id}-listbox`}
        onClick={() => open ? closeMenu() : openAt(selectedIndex)}
      >
        <span>{options[selectedIndex].label}</span>
        <svg className={`dashboard-subject-chevron${open ? ' is-open' : menuPhase === 'closing' ? ' is-closing' : ''}`} aria-hidden="true" viewBox="0 0 16 16" focusable="false">
          <path d="m4 6 4 4 4-4" />
        </svg>
      </button>
      {menuPhase !== 'closed' && (
        <div
          ref={menuRef}
          className={`dashboard-subject-menu${menuPhase === 'closing' ? ' is-closing' : ''}`}
          role="listbox"
          id={`${id}-listbox`}
          aria-labelledby={`${id}-trigger`}
          aria-hidden={menuPhase === 'closing'}
          inert={menuPhase === 'closing'}
        >
          {options.map((option, index) => (
            <button
              key={option.value}
              ref={(element) => { optionRefs.current[index] = element; }}
              type="button"
              role="option"
              aria-selected={option.value === value}
              tabIndex={focusIndex === index ? 0 : -1}
              className={`dashboard-subject-option${option.value === value ? ' is-selected' : ''}${option.hasData ? '' : ' is-muted'}`}
              onFocus={() => setFocusIndex(index)}
              onClick={() => choose(index)}
            >
              <span>{option.label}</span>
              <span className="dashboard-subject-check" aria-hidden="true">{option.value === value ? '✓' : ''}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
