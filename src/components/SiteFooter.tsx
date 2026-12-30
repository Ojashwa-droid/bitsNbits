import { useLocation } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { PageTransitionLink as Link, usePageNavigate } from './PageTransition';

interface SiteFooterProps {
  minimal?: boolean;
  onNavigate?: (to: string, event: React.MouseEvent<HTMLAnchorElement>) => void;
}

export function SiteFooter({ minimal = false, onNavigate }: SiteFooterProps) {
  const { signOut, user } = useAuth();
  const { pathname } = useLocation();
  const navigate = usePageNavigate();
  const handleLinkClick = (to: string) => (event: React.MouseEvent<HTMLAnchorElement>) => onNavigate?.(to, event);

  return (
    <footer className="site-footer">
      <div className="site-footer-inner">
        <div className="footer-brand">
          <Link className="footer-brand-name" to={user ? '/' : '/home'} onClick={handleLinkClick(user ? '/' : '/home')}>
            <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
              <rect x="1" y="1" width="7" height="7" fill="var(--accent)" />
              <rect x="10" y="1" width="7" height="7" fill="currentColor" />
              <rect x="1" y="10" width="7" height="7" fill="none" stroke="currentColor" strokeWidth="1.5" />
              <rect x="10" y="10" width="7" height="7" fill="var(--accent)" opacity="0.45" />
            </svg>
            <span>bitsNbits</span>
          </Link>
        </div>
        {!minimal && (
          <nav className="footer-navigation" aria-label="Footer">
            {[
              { label: 'Dashboard', to: '/dashboard' },
              { label: 'Upload', to: '/upload' },
              { label: 'Quiz', to: '/quiz' },
              { label: 'Progress', to: '/progress' },
            ].map(({ label, to }) => (
              <Link key={to} to={to} onClick={handleLinkClick(to)}
                aria-current={(to === '/quiz' ? pathname.startsWith('/quiz') : pathname === to) ? 'page' : undefined}>
                {label}
              </Link>
            ))}
            {user && (
              <button type="button" className="footer-signout" onClick={async () => {
                await signOut();
                navigate('/login', { replace: true });
              }}>Sign out</button>
            )}
          </nav>
        )}
        <div className="footer-bottom">
          <span className="footer-copyright">© 2026 bitsNbits · GATE CSE</span>
          <span className="illustration-credits">
            Illustrations by <a href="https://storyset.com" target="_blank" rel="noreferrer noopener">Storyset</a>
            {' '}and <a href="https://undraw.co/" target="_blank" rel="noreferrer noopener">unDraw</a>
          </span>
        </div>
      </div>
    </footer>
  );
}
