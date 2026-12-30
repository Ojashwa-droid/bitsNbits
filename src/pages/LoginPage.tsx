import { useCallback, useState } from 'react';
import { Navigate, useNavigationType } from 'react-router-dom';
import { motion } from 'motion/react';
import { checkInvite, readGoogleEmail } from '../api/auth';
import { GoogleSignInButton } from '../components/GoogleSignInButton';
import { completePageEnter, completePageExit, PageTransitionLink as Link, usePageMotionPhase, usePageNavigate } from '../components/PageTransition';
import { SiteFooter } from '../components/SiteFooter';
import { TopBar } from '../components/TopBar';
import { useAuth } from '../hooks/useAuth';
import { useDemoAccess } from '../hooks/useDemoAccess';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { PAGE_TRANSITION_VARIANTS } from '../motion/config';

export function LoginPage() {
  useDocumentTitle('Sign in | bitsNbits');
  const { status, developerSignIn } = useAuth();
  const { startDemo } = useDemoAccess();
  const navigate = usePageNavigate();
  const navigationType = useNavigationType();
  const pageMotionPhase = usePageMotionPhase();
  const [invite, setInvite] = useState<{ email?: string } | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID?.trim();

  const handleStartDemo = () => {
    startDemo();
    navigate('/demo');
  };

  const handleCredential = useCallback((credential?: string) => {
    setError('');
    setInvite(checkInvite(credential ? readGoogleEmail(credential) : undefined));
  }, []);

  if (status === 'authenticated') return <Navigate to="/" replace />;

  return (
    <>
      <a className="skip-link" href="#main-content">Skip to main content</a>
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
        <div className="login-content">
          <section className="login-card" aria-labelledby="login-heading">
            {invite ? (
              <>
                <h1 id="login-heading" className="login-title">Invite-only for now.</h1>
                {invite.email && <p className="login-email">{invite.email}</p>}
                <p className="login-copy">This account hasn't been invited yet. You can still try sample GATE CSE questions.</p>
                <div className="login-actions">
                  <button type="button" className="btn btn-primary btn-block" onClick={handleStartDemo}>Try the demo</button>
                  <button type="button" className="btn btn-secondary btn-block" onClick={() => { setInvite(null); setError(''); }}>
                    Use another account
                  </button>
                </div>
              </>
            ) : (
              <>
                <h1 id="login-heading" className="login-title">Ready to practise?</h1>
                <p className="login-copy">Sign in with your invited Google account to continue your GATE preparation.</p>
                {clientId ? (
                  <GoogleSignInButton clientId={clientId} onCredential={handleCredential} onError={setError} />
                ) : (
                  <button type="button" className="btn btn-primary btn-block" onClick={() => handleCredential()}>
                    Continue with Google
                  </button>
                )}
                {error && <p className="inline-notice is-error" role="alert">{error}</p>}
                <button type="button" className="btn btn-secondary btn-block" onClick={handleStartDemo}>Try the demo</button>
                <p className="login-demo-note">No sign-in required for the demo.</p>
              </>
            )}
            <Link className="login-developer-link" to="/home#how-it-works">See how it works</Link>
          </section>
          {import.meta.env.DEV && developerSignIn && (
            <button type="button" className="login-developer-link" disabled={busy} onClick={async () => {
              setBusy(true);
              try { await developerSignIn(); }
              catch { setError('Developer login failed. Please try again.'); }
              finally { setBusy(false); }
            }}>Developer login</button>
          )}
        </div>
      </motion.main>
      <SiteFooter minimal />
    </>
  );
}
