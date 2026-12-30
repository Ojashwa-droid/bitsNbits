import { useCallback, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import type { EffectiveTheme } from '../types';
import { STORAGE_KEYS } from '../api/client';

let themeTransitionId = 0;
let activeThemeTransition: ViewTransition | undefined;

function getThemePreference(): EffectiveTheme {
  try {
    const val = window.localStorage.getItem(STORAGE_KEYS.theme);
    if (val === 'light' || val === 'dark') return val;
  } catch {
    /* ignore storage errors */
  }
  return 'light';
}

function applyThemeToRoot(theme: EffectiveTheme): void {
  document.documentElement.dataset.theme = theme;
}

export function useTheme() {
  const [preference, setPreference] = useState<EffectiveTheme>(() => getThemePreference());
  const effectiveTheme = preference;
  const currentTheme = useRef(effectiveTheme);
  useEffect(() => {
    currentTheme.current = effectiveTheme;
  }, [effectiveTheme]);

  useEffect(() => {
    applyThemeToRoot(preference);
  }, [preference]);

  const toggleTheme = useCallback(
    () => {
      const nextTheme: EffectiveTheme = currentTheme.current === 'dark' ? 'light' : 'dark';
      currentTheme.current = nextTheme;
      try {
        window.localStorage.setItem(STORAGE_KEYS.theme, nextTheme);
      } catch {
        /* ignore storage errors */
      }

      const id = ++themeTransitionId;
      const root = document.documentElement;
      activeThemeTransition?.skipTransition();
      activeThemeTransition = undefined;
      root.dataset.themeTransition = 'active';
      const clearTransition = () => {
        if (id === themeTransitionId) {
          delete root.dataset.themeTransition;
          activeThemeTransition = undefined;
        }
      };
      const updateTheme = () => {
        if (id !== themeTransitionId) return;
        flushSync(() => {
          applyThemeToRoot(nextTheme);
          setPreference(nextTheme);
        });
      };
      const switchInstantly = () => {
        updateTheme();
        // Commit the new styles while transitions are suppressed.
        void root.offsetWidth;
        requestAnimationFrame(() => requestAnimationFrame(clearTransition));
      };

      if (typeof document.startViewTransition !== 'function' ||
          window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
        switchInstantly();
        return;
      }
      try {
        const transition = document.startViewTransition(updateTheme);
        activeThemeTransition = transition;
        // A rapid second toggle can skip the first transition.
        void transition.ready.catch(() => {});
        void transition.finished.then(clearTransition, clearTransition);
      } catch {
        switchInstantly();
      }
    },
    [],
  );

  return {
    preference,
    effectiveTheme,
    isDark: effectiveTheme === 'dark',
    toggleTheme,
  };
}
