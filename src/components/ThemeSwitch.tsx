import { useRef } from 'react';
import { useTheme } from '../hooks/useTheme';

export function ThemeSwitch() {
  const btnRef = useRef<HTMLButtonElement | null>(null);
  const { isDark, toggleTheme } = useTheme();

  return (
    <button
      ref={btnRef}
      type="button"
      className="theme-switch"
      id="theme-switch"
      role="switch"
      aria-checked={isDark}
      aria-label="Dark mode"
      title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      onClick={() => toggleTheme(btnRef.current)}
    >
      <span className="theme-switch-track" aria-hidden="true">
        <span className="theme-switch-thumb">
          <svg
            className="theme-switch-icon theme-icon-sun"
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            aria-hidden="true"
          >
            <circle cx="8" cy="8" r="3" />
            <path d="M8 1v2M8 13v2M1 8h2M13 8h2M3 3l1.5 1.5M11.5 11.5L13 13M13 3l-1.5 1.5M4.5 11.5L3 13" />
          </svg>
          <svg
            className="theme-switch-icon theme-icon-moon"
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            aria-hidden="true"
          >
            <path d="M13.5 9.8A5.8 5.8 0 0 1 6.2 2.5a6 6 0 1 0 7.3 7.3Z" />
          </svg>
        </span>
      </span>
    </button>
  );
}
