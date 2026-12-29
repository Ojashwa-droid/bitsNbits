import type { ReactNode } from 'react';
import { motion } from 'motion/react';
import { useLocation, useNavigationType } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { PAGE_TRANSITION_VARIANTS } from '../motion/config';
import { completePageEnter, completePageExit, PageTransitionLink as Link, usePageMotionPhase, usePageNavigate } from './PageTransition';
import { TopBar } from './TopBar';

interface LayoutProps {
  children: ReactNode;
  homeMode?: boolean;
  hideNav?: boolean;
  footerText?: string;
  footerLinks?: Array<{ label: string; to: string }>;
  onNavigate?: (to: string, e: React.MouseEvent<HTMLAnchorElement>) => void;
}

export function Layout({
  children,
  homeMode = false,
  hideNav = false,
  footerText,
  footerLinks,
  onNavigate,
}: LayoutProps) {
  const { signOut, user } = useAuth();
  const { pathname } = useLocation();
  const navigationType = useNavigationType();
  const navigate = usePageNavigate();
  const pageMotionPhase = usePageMotionPhase();

  const handleLinkClick = (to: string) => (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (onNavigate) onNavigate(to, e);
  };

  const handleSignOut = async () => {
    await signOut();
    navigate('/login', { replace: true });
  };

  return (
    <>
      <a className="skip-link" href="#main-content">
        Skip to main content
      </a>
      <TopBar hideNav={hideNav} onNavigate={onNavigate} />
      <motion.main
        id="main-content"
        className={homeMode ? 'page-main home-main' : 'page-main'}
        initial={pageMotionPhase === 'enter' || navigationType === 'POP' ? 'hidden' : false}
        animate={pageMotionPhase === 'exit' ? 'exit' : 'visible'}
        variants={PAGE_TRANSITION_VARIANTS}
        onAnimationComplete={(definition) => {
          if (definition === 'exit') completePageExit();
          if (definition === 'visible') completePageEnter();
        }}
      >
        {children}
      </motion.main>
      <footer className="site-footer">
        <div className="site-footer-inner">
          <div className="footer-brand">
            <Link className="footer-brand-name" to="/" onClick={handleLinkClick('/')}>
              <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
                <rect x="1" y="1" width="7" height="7" fill="var(--accent)" />
                <rect x="10" y="1" width="7" height="7" fill="currentColor" />
                <rect x="1" y="10" width="7" height="7" fill="none" stroke="currentColor" strokeWidth="1.5" />
                <rect x="10" y="10" width="7" height="7" fill="var(--accent)" opacity="0.45" />
              </svg>
              <span>bitsNbits</span>
            </Link>
            <span className="footer-tagline">Turn your notes into daily recall.</span>
          </div>
          <nav className="footer-navigation" aria-label="Footer">
            {[
              { label: 'Dashboard', to: '/dashboard' },
              { label: 'Upload', to: '/upload' },
              { label: 'Quiz', to: '/quiz' },
              { label: 'Progress', to: '/progress' },
            ].map((lnk) => {
              const isCurrent = lnk.to === '/quiz' ? pathname.startsWith('/quiz') : pathname === lnk.to;
              return (
                <Link
                  key={lnk.to}
                  to={lnk.to}
                  onClick={handleLinkClick(lnk.to)}
                  aria-current={isCurrent ? 'page' : undefined}
                >
                  {lnk.label}
                </Link>
              );
            })}
            {user && (
              <button type="button" className="footer-signout" onClick={handleSignOut}>
                Sign out
              </button>
            )}
          </nav>
          <div className="footer-bottom">
            <span className="footer-copyright">© 2026 bitsNbits · GATE CSE recall practice</span>
            <span className="illustration-credits">
              Illustrations by{' '}
              <a href="https://storyset.com" target="_blank" rel="noreferrer noopener">Storyset</a>
              {' '}and{' '}
              <a href="https://undraw.co/" target="_blank" rel="noreferrer noopener">unDraw</a>
            </span>
          </div>
        </div>
      </footer>
    </>
  );
}
