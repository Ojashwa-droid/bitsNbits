import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import { createPortal } from 'react-dom';

export interface PickerOption {
  value: string;
  label: string;
  disabled?: boolean;
  muted?: boolean;
}

export function OptionPicker({ value, options, onChange, label, align = 'right' }: {
  value: string;
  options: PickerOption[];
  onChange: (value: string) => void;
  label: string;
  align?: 'left' | 'right';
}) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const rows = useRef<Array<HTMLButtonElement | null>>([]);
  const closeTimer = useRef<number | null>(null);
  const searchTimer = useRef<number | null>(null);
  const search = useRef('');
  const [phase, setPhase] = useState<'closed' | 'open' | 'closing'>('closed');
  const [focusIndex, setFocusIndex] = useState(0);
  const selected = Math.max(0, options.findIndex((option) => option.value === value));
  const open = phase === 'open';

  const close = () => {
    if (closeTimer.current !== null) window.clearTimeout(closeTimer.current);
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) setPhase('closed');
    else {
      setPhase('closing');
      closeTimer.current = window.setTimeout(() => setPhase('closed'), 120);
    }
    search.current = '';
  };
  const show = () => {
    if (closeTimer.current !== null) window.clearTimeout(closeTimer.current);
    setFocusIndex(options[selected]?.disabled ? options.findIndex((option) => !option.disabled) : selected);
    setPhase('open');
  };

  useEffect(() => () => {
    if (closeTimer.current !== null) window.clearTimeout(closeTimer.current);
    if (searchTimer.current !== null) window.clearTimeout(searchTimer.current);
  }, []);

  useEffect(() => {
    if (!open) return;
    const row = rows.current[focusIndex];
    const list = menu.current;
    if (!row || !list) return;
    row.focus({ preventScroll: true });
    if (row.offsetTop < list.scrollTop) list.scrollTop = row.offsetTop;
    else if (row.offsetTop + row.offsetHeight > list.scrollTop + list.clientHeight)
      list.scrollTop = row.offsetTop + row.offsetHeight - list.clientHeight;
  }, [open, focusIndex]);

  useLayoutEffect(() => {
    if (phase === 'closed') return;
    const place = () => {
      const list = menu.current;
      const rect = trigger.current?.getBoundingClientRect();
      if (!list || !rect) return;
      const bounds = root.current?.closest('.dashboard-page, .quiz-setup-form, .page-main')?.getBoundingClientRect();
      const left = Math.max(12, bounds?.left ?? 12);
      const right = Math.min(window.innerWidth - 12, bounds?.right ?? window.innerWidth - 12);
      const width = Math.max(0, right - left);
      list.style.maxWidth = width + 'px';
      list.style.minWidth = Math.min(width, Math.max(176, rect.width)) + 'px';
      const x = align === 'left' ? rect.left : rect.right - list.offsetWidth;
      list.style.left = Math.max(left, Math.min(x, right - list.offsetWidth)) + 'px';
      const above = rect.top - 12, below = window.innerHeight - rect.bottom - 12;
      const up = below < Math.min(list.scrollHeight, 360) && above > below;
      const height = Math.max(0, Math.min(360, up ? above - 6 : below - 6));
      list.style.maxHeight = height + 'px';
      list.style.top = (up ? rect.top - 6 - Math.min(list.scrollHeight, height) : rect.bottom + 6) + 'px';
      list.dataset.vertical = up ? 'up' : 'down';
    };
    place();
    const observer = new ResizeObserver(place);
    if (trigger.current) observer.observe(trigger.current);
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    return () => { observer.disconnect(); window.removeEventListener('resize', place); window.removeEventListener('scroll', place, true); };
  }, [phase, align, options.length, value]);

  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      if (event.target instanceof Node && !root.current?.contains(event.target) && !menu.current?.contains(event.target)) close();
    };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [open]);

  const choose = (index: number) => {
    if (options[index]?.disabled) return;
    onChange(options[index].value);
    close();
    trigger.current?.focus();
  };
  const keyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!open) {
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') { event.preventDefault(); show(); }
      return;
    }
    if (event.key === 'Escape') { event.preventDefault(); close(); trigger.current?.focus(); }
    else if (event.key === 'Tab') { close(); trigger.current?.focus(); }
    else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const step = event.key === 'ArrowDown' ? 1 : -1;
      let next = focusIndex;
      for (let i = 0; i < options.length; i++) {
        next = (next + step + options.length) % options.length;
        if (!options[next].disabled) { setFocusIndex(next); break; }
      }
    } else if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault();
      const indexes = options.map((_, index) => index).filter((index) => !options[index].disabled);
      setFocusIndex(event.key === 'Home' ? indexes[0] : indexes[indexes.length - 1]);
    } else if (event.key.length === 1 && /\S/.test(event.key)) {
      search.current += event.key.toLocaleLowerCase();
      const index = options.findIndex((option) => !option.disabled && option.label.toLocaleLowerCase().startsWith(search.current));
      if (index >= 0) setFocusIndex(index);
      if (searchTimer.current !== null) window.clearTimeout(searchTimer.current);
      searchTimer.current = window.setTimeout(() => { search.current = ''; }, 650);
    }
  };

  return (
    <div className="dashboard-subject-picker" ref={root} onKeyDown={keyDown}>
      <button ref={trigger} type="button" className="dashboard-subject-trigger" id={id + '-trigger'}
        style={{ '--subject-trigger-ch': ((options[selected]?.label.length ?? 0) + 2) + 'ch' } as CSSProperties}
        aria-label={label + ': ' + (options[selected]?.label ?? '')} aria-haspopup="listbox" aria-expanded={open}
        aria-controls={phase !== 'closed' ? id + '-listbox' : undefined} onClick={() => open ? close() : show()}>
        <span>{options[selected]?.label}</span>
        <svg className={'dashboard-subject-chevron' + (open ? ' is-open' : '')} aria-hidden="true" viewBox="0 0 16 16"><path d="m4 6 4 4 4-4" /></svg>
      </button>
      {phase !== 'closed' && createPortal(
        <div ref={menu} id={id + '-listbox'} role="listbox" aria-label={label} aria-hidden={!open} inert={!open}
          className={'dashboard-subject-menu' + (!open ? ' is-closing' : '')}>
          {options.map((option, index) => (
            <button key={option.value} ref={(element) => { rows.current[index] = element; }} type="button" role="option"
              aria-selected={option.value === value} disabled={option.disabled} tabIndex={focusIndex === index ? 0 : -1}
              className={'dashboard-subject-option' + (option.value === value ? ' is-selected' : '') + (option.muted || option.disabled ? ' is-muted' : '')}
              onFocus={() => setFocusIndex(index)} onClick={() => choose(index)}>
              <span>{option.label}</span><span className="dashboard-subject-check" aria-hidden="true">{option.value === value ? '✓' : ''}</span>
            </button>
          ))}
        </div>, document.body,
      )}
    </div>
  );
}
