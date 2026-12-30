import { useCallback, useEffect, useRef, useState, type MouseEvent } from 'react';
import { useLocation } from 'react-router-dom';
import { PageTransitionLink as Link } from './PageTransition';
import { ThemeSwitch } from './ThemeSwitch';
import { useAuth } from '../hooks/useAuth';

interface TopBarProps {
  minimal?: boolean;
  hideNav?: boolean;
  onNavigate?: (to: string, e: MouseEvent<HTMLAnchorElement>) => void;
}

export function TopBar({ minimal = false, hideNav = false, onNavigate }: TopBarProps) {
  const { pathname } = useLocation();
  const { status } = useAuth();
  const homeTo = status === 'authenticated' ? '/' : '/home';
  const isQuizSection = pathname === '/quiz' || pathname.startsWith('/quiz/');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const mobileNavButtonRef = useRef<HTMLButtonElement | null>(null);
  const mobileNavRef = useRef<HTMLElement | null>(null);

  const closeMobileNav = useCallback(() => {
    const focused = document.activeElement;
    if (focused instanceof HTMLElement && mobileNavRef.current?.contains(focused)) {
      const toggle = mobileNavButtonRef.current;
      if (toggle && toggle.getClientRects().length) {
        toggle.focus({ preventScroll: true });
      } else {
        focused.blur();
      }
    }
    setMobileNavOpen(false);
  }, []);

  const navItems = status !== 'authenticated' ? [
    { label: 'Home', to: '/home', active: pathname === '/home' },
    { label: 'Sign in', to: '/login', active: pathname === '/login' },
  ] : [
    { label: 'Home', to: homeTo, active: pathname === '/' || pathname === '/home' },
    { label: 'Dashboard', to: '/dashboard', active: pathname === '/dashboard' },
    { label: 'Upload', to: '/upload', active: pathname === '/upload' },
    { label: 'Quiz', to: '/quiz', active: isQuizSection },
    { label: 'Progress', to: '/progress', active: pathname === '/progress' },
  ];

  const handleClick = (to: string) => (e: React.MouseEvent<HTMLAnchorElement>) => {
    closeMobileNav();
    if (onNavigate) onNavigate(to, e);
  };

  const renderNavLinks = (className: string) =>
    navItems.map((item) => (
      <Link
        key={item.to}
        className={className}
        to={item.to}
        aria-current={item.active ? 'page' : undefined}
        onClick={handleClick(item.to)}
      >
        {className === 'nav-link' ? <span className="nav-link-label">{item.label}</span> : item.label}
      </Link>
    ));

  useEffect(() => {
    closeMobileNav();
  }, [pathname, minimal, hideNav, closeMobileNav]);

  useEffect(() => {
    const desktopQuery = window.matchMedia('(min-width: 720px)');
    const closeOnDesktop = () => {
      if (desktopQuery.matches) closeMobileNav();
    };

    closeOnDesktop();
    desktopQuery.addEventListener('change', closeOnDesktop);
    return () => desktopQuery.removeEventListener('change', closeOnDesktop);
  }, [closeMobileNav]);

  useEffect(() => {
    if (!mobileNavOpen) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (
        event.target instanceof Node &&
        !mobileNavRef.current?.contains(event.target) &&
        !mobileNavButtonRef.current?.contains(event.target)
      ) {
        closeMobileNav();
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeMobileNav();
        mobileNavButtonRef.current?.focus();
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [mobileNavOpen, closeMobileNav]);

  return (
    <header className="topbar">
      <div className="topbar-inner">
        {!minimal && !hideNav && (
          <button
            ref={mobileNavButtonRef}
            type="button"
            className="mobile-nav-toggle"
            aria-label={mobileNavOpen ? 'Close navigation' : 'Open navigation'}
            aria-expanded={mobileNavOpen}
            aria-controls="mobile-primary-navigation"
            onClick={() => mobileNavOpen ? closeMobileNav() : setMobileNavOpen(true)}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
              <path className="menu-line-top" d="M4 7h16" />
              <path className="menu-line-middle" d="M4 12h16" />
              <path className="menu-line-bottom" d="M4 17h16" />
            </svg>
          </button>
        )}
        <Link className="brand" to={homeTo} onClick={handleClick(homeTo)}>
          <svg className="brand-mark" width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
            <rect x="1" y="1" width="7" height="7" fill="var(--accent)" />
            <rect x="10" y="1" width="7" height="7" fill="currentColor" />
            <rect x="1" y="10" width="7" height="7" fill="none" stroke="currentColor" strokeWidth="1.5" />
            <rect x="10" y="10" width="7" height="7" fill="var(--accent)" opacity="0.45" />
          </svg>
          <span>bitsNbits</span>
        </Link>
        <div className="topbar-right">
          {!minimal && !hideNav && (
            <>
              <nav className="topnav" aria-label="Primary">
                {renderNavLinks('nav-link')}
              </nav>
              <nav
                ref={mobileNavRef}
                id="mobile-primary-navigation"
                className={`mobile-nav-panel${mobileNavOpen ? ' is-open' : ''}`}
                aria-label="Primary"
                inert={!mobileNavOpen}
              >
                {renderNavLinks('mobile-nav-link')}
              </nav>
            </>
          )}
          <ThemeSwitch />
        </div>
      </div>
    </header>
  );
}
