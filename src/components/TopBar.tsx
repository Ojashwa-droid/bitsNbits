import { Link, useLocation } from 'react-router-dom';
import { ThemeSwitch } from './ThemeSwitch';

interface TopBarProps {
  minimal?: boolean;
  onNavigate?: (to: string, e: React.MouseEvent<HTMLAnchorElement>) => void;
}

export function TopBar({ minimal = false, onNavigate }: TopBarProps) {
  const { pathname } = useLocation();
  const isQuizSection = pathname === '/quiz' || pathname.startsWith('/quiz/');

  const handleClick = (to: string) => (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (onNavigate) onNavigate(to, e);
  };

  return (
    <header className="topbar">
      <div className="topbar-inner">
        <Link className="brand" to="/" onClick={handleClick('/')}>
          <svg className="brand-mark" width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
            <rect x="1" y="1" width="7" height="7" fill="var(--accent)" />
            <rect x="10" y="1" width="7" height="7" fill="currentColor" />
            <rect x="1" y="10" width="7" height="7" fill="none" stroke="currentColor" strokeWidth="1.5" />
            <rect x="10" y="10" width="7" height="7" fill="var(--accent)" opacity="0.45" />
          </svg>
          <span>bitsNbits</span>
        </Link>
        <div className="topbar-right">
          {!minimal && (
            <nav className="topnav" aria-label="Primary">
              <Link
                className="nav-link"
                to="/upload"
                aria-current={pathname === '/upload' ? 'page' : undefined}
                onClick={handleClick('/upload')}
              >
                Upload
              </Link>
              <Link
                className="nav-link"
                to="/quiz"
                aria-current={isQuizSection ? 'page' : undefined}
                onClick={handleClick('/quiz')}
              >
                Quiz
              </Link>
              <Link
                className="nav-link"
                to="/progress"
                aria-current={pathname === '/progress' ? 'page' : undefined}
                onClick={handleClick('/progress')}
              >
                Progress
              </Link>
            </nav>
          )}
          <ThemeSwitch />
        </div>
      </div>
    </header>
  );
}
