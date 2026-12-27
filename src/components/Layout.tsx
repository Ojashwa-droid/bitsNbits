import type { ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { TopBar } from './TopBar';

interface LayoutProps {
  children: ReactNode;
  homeMode?: boolean;
  footerText?: string;
  footerLinks?: Array<{ label: string; to: string }>;
  onNavigate?: (to: string, e: React.MouseEvent<HTMLAnchorElement>) => void;
}

export function Layout({ children, homeMode = false, footerText, footerLinks, onNavigate }: LayoutProps) {
  const { signOut, user } = useAuth();
  const navigate = useNavigate();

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
      <TopBar onNavigate={onNavigate} />
      <main id="main-content" className={homeMode ? 'page-main home-main' : 'page-main'}>
        {children}
      </main>
      <footer className="site-footer">
        <div className="site-footer-inner">
          <span>{footerText || 'bitsNbits · GATE CSE recall practice'}</span>
          <div className="footer-links">
            {(footerLinks || []).map((lnk) => (
              <Link key={lnk.to + lnk.label} to={lnk.to} onClick={handleLinkClick(lnk.to)}>
                {lnk.label}
              </Link>
            ))}
            {user && (
              <button type="button" className="footer-signout-btn" onClick={handleSignOut}>
                Sign out
              </button>
            )}
          </div>
        </div>
      </footer>
    </>
  );
}
