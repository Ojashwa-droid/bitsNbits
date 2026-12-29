import { useEffect, useState } from 'react';
import { Navigate, useLocation, useNavigationType, useSearchParams } from 'react-router-dom';
import { motion } from 'motion/react';
import { TopBar } from '../components/TopBar';
import { completePageEnter, completePageExit, usePageMotionPhase, usePageNavigate } from '../components/PageTransition';
import { useAuth } from '../hooks/useAuth';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { PAGE_TRANSITION_VARIANTS } from '../motion/config';

function GoogleMark() {
  return (
    <svg className="login-google-icon" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M21.8 12.23c0-.71-.06-1.4-.18-2.06H12v3.9h5.5a4.71 4.71 0 0 1-2.04 3.09v2.56h3.3c1.93-1.78 3.04-4.4 3.04-7.49Z"
        fill="currentColor"
      />
      <path
        d="M12 22c2.76 0 5.07-.91 6.76-2.48l-3.3-2.56c-.91.61-2.08.97-3.46.97-2.66 0-4.92-1.8-5.73-4.22H2.86v2.64A10.2 10.2 0 0 0 12 22Z"
        fill="currentColor"
        opacity="0.72"
      />
      <path
        d="M6.27 13.71A6.13 6.13 0 0 1 5.95 12c0-.59.11-1.17.32-1.71V7.65H2.86A10.2 10.2 0 0 0 1.8 12c0 1.65.4 3.21 1.06 4.35l3.41-2.64Z"
        fill="currentColor"
        opacity="0.45"
      />
      <path
        d="M12 6.07c1.5 0 2.84.52 3.9 1.53l2.92-2.92C17.06 3.04 14.76 2 12 2a10.2 10.2 0 0 0-9.14 5.65l3.41 2.64C7.08 7.87 9.34 6.07 12 6.07Z"
        fill="currentColor"
        opacity="0.88"
      />
    </svg>
  );
}

export function LoginPage() {
  useDocumentTitle('Sign in | bitsNbits');
  const { status, user, signInWithGoogle, resetNotInvited } = useAuth();
  const navigate = usePageNavigate();
  const location = useLocation();
  const navigationType = useNavigationType();
  const [searchParams, setSearchParams] = useSearchParams();
  const pageMotionPhase = usePageMotionPhase();
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const from = (location.state as { from?: string } | null)?.from || '/';
  const inviteDeniedParam = searchParams.get('invite') === 'denied';

  useEffect(() => {
    if (inviteDeniedParam && status === 'unauthenticated' && !busy) {
      setBusy(true);
      signInWithGoogle({ invited: false })
        .catch(() => setErrorMsg('Unable to check invite status.'))
        .finally(() => setBusy(false));
    }
  }, [inviteDeniedParam, status, busy, signInWithGoogle]);

  if (status === 'authenticated') {
    return <Navigate to={from} replace />;
  }

  const handleSignIn = async (invited: boolean) => {
    setErrorMsg('');
    setBusy(true);
    try {
      const result = await signInWithGoogle({ invited });
      if (result.invited) {
        navigate(from, { replace: true });
      }
    } catch {
      setErrorMsg('Sign-in failed. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const handleTryAnother = () => {
    setErrorMsg('');
    if (inviteDeniedParam) {
      const next = new URLSearchParams(searchParams);
      next.delete('invite');
      setSearchParams(next, { replace: true });
    }
    resetNotInvited();
  };

  return (
    <>
      <a className="skip-link" href="#main-content">
        Skip to main content
      </a>
      <TopBar minimal />
      <motion.main
        id="main-content"
        className="login-shell"
        initial={pageMotionPhase === 'enter' || navigationType === 'POP' ? 'hidden' : false}
        animate={pageMotionPhase === 'exit' ? 'exit' : 'visible'}
        variants={PAGE_TRANSITION_VARIANTS}
        onAnimationComplete={(definition) => {
          if (definition === 'exit') completePageExit();
          if (definition === 'visible') completePageEnter();
        }}
      >
        {status === 'not_invited' ? (
          <section className="login-card" aria-label="Invite required">
            <span className="kicker is-tight">Invite only</span>
            <h1 className="login-title">This account isn’t invited yet</h1>
            <p className="login-copy">
              <strong>{user?.email || 'That Google account'}</strong> is not on the bitsNbits early access list. Ask
              the workspace owner to invite your email before signing in.
            </p>
            <div className="stack-sm">
              <button type="button" className="btn btn-primary btn-block" onClick={handleTryAnother}>
                Try another account
              </button>
              <p className="login-invite-note">bitsNbits is currently invite only for GATE CSE practice.</p>
            </div>
          </section>
        ) : (
          <section className="login-card" aria-label="Sign in">
            <div className="login-brand-row">
              <svg className="brand-mark" width="22" height="22" viewBox="0 0 18 18" aria-hidden="true">
                <rect x="1" y="1" width="7" height="7" fill="var(--accent)" />
                <rect x="10" y="1" width="7" height="7" fill="currentColor" />
                <rect x="1" y="10" width="7" height="7" fill="none" stroke="currentColor" strokeWidth="1.5" />
                <rect x="10" y="10" width="7" height="7" fill="var(--accent)" opacity="0.45" />
              </svg>
              <span className="kicker is-tight is-flush">GATE CSE recall practice</span>
            </div>
            <h1 className="login-title">Sign in to bitsNbits</h1>
            <p className="login-copy">
              Continue with Google to open your daily target, activity grid, quizzes, and recall map.
            </p>
            <div className="stack-sm">
              <button
                type="button"
                className="btn btn-primary btn-block"
                disabled={busy || status === 'loading'}
                onClick={() => handleSignIn(true)}
              >
                <GoogleMark />
                <span>{busy ? 'Signing in…' : 'Continue with Google'}</span>
              </button>
              {errorMsg && (
                <p className="inline-notice is-error" role="alert">
                  {errorMsg}
                </p>
              )}
              <p className="login-invite-note">Invite only · Access is limited to approved Google accounts.</p>
            </div>
            <div className="login-demo-row">
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                disabled={busy || status === 'loading'}
                onClick={() => handleSignIn(false)}
              >
                Preview “not invited” state
              </button>
              <span className="login-invite-note">Mock authentication for local development.</span>
            </div>
          </section>
        )}
      </motion.main>
      <footer className="site-footer">
        <div className="site-footer-inner">
          <span>bitsNbits · GATE CSE recall practice</span>
        </div>
      </footer>
    </>
  );
}
