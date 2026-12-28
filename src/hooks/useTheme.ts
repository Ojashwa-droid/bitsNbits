import { useCallback, useEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import type { EffectiveTheme, ThemePreference } from '../types';
import { STORAGE_KEYS } from '../api/client';

let themeTransitionId = 0;

function getThemePreference(): ThemePreference {
  try {
    const val = window.localStorage.getItem(STORAGE_KEYS.theme);
    if (val === 'light' || val === 'dark') return val;
  } catch {
    /* ignore storage errors */
  }
  return 'system';
}

function getSystemTheme(): EffectiveTheme {
  try {
    if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
      return 'dark';
    }
  } catch {
    /* ignore matchMedia errors */
  }
  return 'light';
}

function applyThemeToRoot(pref: ThemePreference): void {
  const root = document.documentElement;
  if (pref === 'light' || pref === 'dark') {
    root.setAttribute('data-theme', pref);
  } else {
    root.removeAttribute('data-theme');
  }
}

export function useTheme() {
  const [preference, setPreference] = useState<ThemePreference>(() => getThemePreference());
  const [systemTheme, setSystemTheme] = useState<EffectiveTheme>(() => getSystemTheme());

  const effectiveTheme: EffectiveTheme = preference === 'system' ? systemTheme : preference;

  useEffect(() => {
    applyThemeToRoot(preference);
  }, [preference]);

  useEffect(() => {
    if (!window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => setSystemTheme(mq.matches ? 'dark' : 'light');
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', onChange);
      return () => mq.removeEventListener('change', onChange);
    }
    return undefined;
  }, []);

  const toggleTheme = useCallback(
    (anchorEl?: HTMLElement | null) => {
      const nextTheme: EffectiveTheme = effectiveTheme === 'dark' ? 'light' : 'dark';
      try {
        window.localStorage.setItem(STORAGE_KEYS.theme, nextTheme);
      } catch {
        /* ignore storage errors */
      }

      let reduceMotion = false;
      try {
        reduceMotion = Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
      } catch {
        reduceMotion = false;
      }

      const startViewTransition = (
        document as Document & {
          startViewTransition?: (cb: () => void) => { ready?: Promise<void>; finished?: Promise<void> };
        }
      ).startViewTransition;

      if (typeof startViewTransition !== 'function' || reduceMotion || !anchorEl) {
        applyThemeToRoot(nextTheme);
        setPreference(nextTheme);
        return;
      }

      const rect = anchorEl.getBoundingClientRect();
      const x = rect.left + rect.width / 2;
      const y = rect.top + rect.height / 2;
      const endRadius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));

      const id = ++themeTransitionId;
      const root = document.documentElement;
      root.dataset.themeTransition = 'active';
      const clearTransition = () => {
        if (id === themeTransitionId) delete root.dataset.themeTransition;
      };
      let transition: { ready?: Promise<void>; finished?: Promise<void> };
      try {
        transition = startViewTransition.call(document, () => {
          flushSync(() => {
            applyThemeToRoot(nextTheme);
            setPreference(nextTheme);
          });
        });
      } catch {
        clearTransition();
        applyThemeToRoot(nextTheme);
        setPreference(nextTheme);
        return;
      }
      if (transition.finished) {
        void transition.finished.then(clearTransition, clearTransition);
      } else {
        clearTransition();
      }

      if (transition && transition.ready && typeof transition.ready.then === 'function') {
        transition.ready
          .then(() => {
            document.documentElement.animate(
              {
                clipPath: [
                  `circle(0px at ${x}px ${y}px)`,
                  `circle(${endRadius}px at ${x}px ${y}px)`,
                ],
              },
              {
                duration: 500,
                easing: 'ease-in-out',
                pseudoElement: '::view-transition-new(root)',
              },
            );
          })
          .catch(() => {
            /* ignore aborted transitions */
          });
      }
    },
    [effectiveTheme],
  );

  return {
    preference,
    effectiveTheme,
    isDark: effectiveTheme === 'dark',
    toggleTheme,
  };
}
