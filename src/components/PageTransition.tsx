import { useCallback, useSyncExternalStore } from 'react';
import { flushSync } from 'react-dom';
import {
  Link,
  resolvePath,
  useLocation,
  useNavigationType,
  useNavigate,
  useResolvedPath,
  useViewTransitionState,
  type LinkProps,
  type NavigateOptions,
  type To,
} from 'react-router-dom';

const reducedMotionQuery = '(prefers-reduced-motion: reduce)';
const motionPreferenceListeners = new Set<() => void>();
let reducedMotionMedia: MediaQueryList | null = null;
let reducedMotionListenerAttached = false;
let pageTransitionActive = false;
let pageTransitionId = 0;
const pageTransitionListeners = new Set<() => void>();

interface NativeViewTransition {
  finished: Promise<void>;
}

type DocumentWithViewTransitions = Document & {
  startViewTransition?: (update: () => void) => NativeViewTransition;
};

function notifyMotionPreferenceChange() {
  motionPreferenceListeners.forEach((listener) => listener());
}

function getReducedMotionMedia(): MediaQueryList | null {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return null;
  if (!reducedMotionMedia) reducedMotionMedia = window.matchMedia(reducedMotionQuery);
  return reducedMotionMedia;
}

function getPrefersReducedMotion(): boolean {
  return getReducedMotionMedia()?.matches ?? false;
}

function subscribeToMotionPreference(listener: () => void): () => void {
  motionPreferenceListeners.add(listener);
  const media = getReducedMotionMedia();
  if (media && !reducedMotionListenerAttached) {
    if (typeof media.addEventListener === 'function') {
      media.addEventListener('change', notifyMotionPreferenceChange);
    } else {
      media.addListener(notifyMotionPreferenceChange);
    }
    reducedMotionListenerAttached = true;
  }

  return () => {
    motionPreferenceListeners.delete(listener);
    if (motionPreferenceListeners.size === 0 && media && reducedMotionListenerAttached) {
      if (typeof media.removeEventListener === 'function') {
        media.removeEventListener('change', notifyMotionPreferenceChange);
      } else {
        media.removeListener(notifyMotionPreferenceChange);
      }
      reducedMotionListenerAttached = false;
      reducedMotionMedia = null;
    }
  };
}

function usePrefersReducedMotion(): boolean {
  return useSyncExternalStore(subscribeToMotionPreference, getPrefersReducedMotion, () => false);
}

function supportsViewTransitions(): boolean {
  return (
    typeof document !== 'undefined' &&
    typeof (document as DocumentWithViewTransitions).startViewTransition === 'function'
  );
}

function subscribeToPageTransition(listener: () => void): () => void {
  pageTransitionListeners.add(listener);
  return () => pageTransitionListeners.delete(listener);
}

function getPageTransitionActive(): boolean {
  return pageTransitionActive;
}

function setPageTransitionActive(active: boolean): void {
  pageTransitionActive = active;
  pageTransitionListeners.forEach((listener) => listener());
}

function startPageTransition(update: () => void): void {
  const startViewTransition = (document as DocumentWithViewTransitions).startViewTransition;
  if (!startViewTransition) {
    update();
    return;
  }

  const transitionId = ++pageTransitionId;
  flushSync(() => setPageTransitionActive(true));

  let transition: NativeViewTransition;
  try {
    transition = startViewTransition.call(document, update);
  } catch (error) {
    flushSync(() => setPageTransitionActive(false));
    update();
    return;
  }

  const finish = () => {
    if (transitionId === pageTransitionId) {
      flushSync(() => setPageTransitionActive(false));
    }
  };
  transition.finished.then(finish, finish);
}

function isUnmodifiedSameTabClick(
  event: React.MouseEvent<HTMLAnchorElement>,
  target: string | undefined,
  reloadDocument: boolean | undefined,
): boolean {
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
  const prefersReducedMotion = usePrefersReducedMotion();
  const shouldTransition =
    supportsViewTransitions() &&
    !prefersReducedMotion &&
    props.viewTransition !== false &&
    resolved.pathname !== location.pathname &&
    !(typeof props.to === 'string' && /^(?:[a-z][a-z\d+.-]*:|\/\/)/i.test(props.to));

  const handleClick = (event: React.MouseEvent<HTMLAnchorElement>) => {
    props.onClick?.(event);
    if (event.defaultPrevented || !shouldTransition || !isUnmodifiedSameTabClick(event, props.target, props.reloadDocument)) {
      return;
    }

    event.preventDefault();
    startPageTransition(() => {
      navigate(props.to, {
        replace: props.replace,
        state: props.state,
        preventScrollReset: props.preventScrollReset,
        relative: props.relative,
        viewTransition: false,
        flushSync: true,
      });
    });
  };

  return <Link {...props} onClick={handleClick} viewTransition={false} />;
}

export function usePageNavigate() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const prefersReducedMotion = usePrefersReducedMotion();

  return useCallback(
    (to: To, options?: NavigateOptions) => {
      const nextPath = resolvePath(to, pathname).pathname;
      const shouldTransition =
        supportsViewTransitions() &&
        !prefersReducedMotion &&
        options?.viewTransition !== false &&
        nextPath !== pathname;

      if (shouldTransition) {
        startPageTransition(() => {
          navigate(to, { ...options, viewTransition: false, flushSync: true });
        });
        return;
      }

      return navigate(to, { ...options, viewTransition: false });
    },
    [navigate, pathname, prefersReducedMotion],
  );
}

export function usePageContentTransition(): boolean {
  const { pathname } = useLocation();
  const routerTransitionActive = useViewTransitionState(pathname);
  const prefersReducedMotion = usePrefersReducedMotion();
  const pageTransitionIsActive = useSyncExternalStore(
    subscribeToPageTransition,
    getPageTransitionActive,
    () => false,
  );

  return (
    supportsViewTransitions() &&
    !prefersReducedMotion &&
    (pageTransitionIsActive || routerTransitionActive)
  );
}

// Back/forward navigation and browsers without View Transitions still get
// an incoming-content animation.
export function usePageEntryMotion(): boolean {
  const navigationType = useNavigationType();
  const prefersReducedMotion = usePrefersReducedMotion();
  return !prefersReducedMotion && (!supportsViewTransitions() || navigationType === 'POP');
}
