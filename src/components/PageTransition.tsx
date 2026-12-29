import { useCallback, useSyncExternalStore } from 'react';
import { Link, resolvePath, useLocation, useNavigate, useResolvedPath, type LinkProps, type NavigateOptions, type To } from 'react-router-dom';

export type PageMotionPhase = 'idle' | 'exit' | 'enter';

let phase: PageMotionPhase = 'idle';
let pendingNavigation: (() => void) | null = null;
const listeners = new Set<() => void>();

function notify() {
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getPhase() {
  return phase;
}

export function usePageMotionPhase(): PageMotionPhase {
  return useSyncExternalStore(subscribe, getPhase, () => 'idle');
}

function beginPageExit(navigate: () => void): boolean {
  if (phase !== 'idle') return false;
  pendingNavigation = navigate;
  phase = 'exit';
  notify();
  return true;
}

export function completePageExit() {
  if (phase !== 'exit') return;
  const navigate = pendingNavigation;
  pendingNavigation = null;
  phase = 'enter';
  try {
    navigate?.();
  } catch {
    phase = 'idle';
  }
  notify();
}

export function completePageEnter() {
  if (phase !== 'enter') return;
  phase = 'idle';
  notify();
}

function isUnmodifiedSameTabClick(
  event: React.MouseEvent<HTMLAnchorElement>,
  target: string | undefined,
  reloadDocument: boolean | undefined,
) {
  return (
    event.button === 0 &&
    !event.metaKey &&
    !event.altKey &&
    !event.ctrlKey &&
    !event.shiftKey &&
    (!target || target === '_self') &&
    !reloadDocument &&
    !event.currentTarget.hasAttribute('download')
  );
}

export function PageTransitionLink(props: LinkProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const resolved = useResolvedPath(props.to);
  const shouldTransition =
    resolved.pathname !== location.pathname &&
    !(typeof props.to === 'string' && /^(?:[a-z][a-z\d+.-]*:|\/\/)/i.test(props.to));

  const handleClick = (event: React.MouseEvent<HTMLAnchorElement>) => {
    props.onClick?.(event);
    if (event.defaultPrevented || !shouldTransition || !isUnmodifiedSameTabClick(event, props.target, props.reloadDocument)) return;
    event.preventDefault();
    beginPageExit(() => {
      navigate(props.to, {
        replace: props.replace,
        state: props.state,
        preventScrollReset: props.preventScrollReset,
        relative: props.relative,
        flushSync: true,
        viewTransition: props.viewTransition ?? true,
      });
    });
  };

  return <Link {...props} onClick={handleClick} viewTransition={false} />;
}

export function usePageNavigate() {
  const navigate = useNavigate();
  const { pathname } = useLocation();

  return useCallback(
    (to: To, options?: NavigateOptions) => {
      const nextPath = resolvePath(to, pathname).pathname;
      if (nextPath === pathname) return navigate(to, options);
      beginPageExit(() => {
        navigate(to, { ...options, flushSync: true, viewTransition: options?.viewTransition ?? true });
      });
    },
    [navigate, pathname],
  );
}
