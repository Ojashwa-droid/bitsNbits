import { useEffect, useRef, useState } from 'react';

interface GoogleIdentity {
  accounts: { id: {
    initialize: (config: { client_id: string; callback: (response: { credential?: string }) => void; ux_mode: 'popup' }) => void;
    renderButton: (element: HTMLElement, config: {
      type: 'standard'; theme: 'outline' | 'outline_dark'; size: 'large'; shape: 'pill';
      text: 'continue_with'; width: string; locale: string; click_listener: () => void;
    }) => void;
  } };
}

let scriptPromise: Promise<GoogleIdentity> | undefined;
let initializedClient: string | undefined;
let credentialListener: ((credential?: string) => void) | undefined;

function loadGoogle(): Promise<GoogleIdentity> {
  const getIdentity = () => (window as unknown as { google?: GoogleIdentity }).google;
  const existing = getIdentity();
  if (existing?.accounts?.id) return Promise.resolve(existing);
  if (!scriptPromise) {
    scriptPromise = new Promise<GoogleIdentity>((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.onload = () => {
        const identity = getIdentity();
        if (identity?.accounts?.id) resolve(identity);
        else { script.remove(); reject(new Error('Google Identity Services unavailable')); }
      };
      script.onerror = () => { script.remove(); reject(new Error('Google Identity Services unavailable')); };
      document.head.appendChild(script);
    }).catch((error: unknown) => { scriptPromise = undefined; throw error; });
  }
  return scriptPromise;
}

export function GoogleSignInButton({ clientId, onCredential, onError }: {
  clientId: string;
  onCredential: (credential?: string) => void;
  onError: (message: string) => void;
}) {
  const container = useRef<HTMLDivElement>(null);
  const [retry, setRetry] = useState(0);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let disposed = false;
    let pending = false;
    let leftWindow = false;
    let timeout: number | undefined;
    const clearPending = () => {
      pending = false;
      leftWindow = false;
      window.clearTimeout(timeout);
    };
    const receive = (credential?: string) => {
      clearPending();
      if (!disposed) {
        if (credential) onCredential(credential);
        else onError('Google sign-in could not finish. Please try again.');
      }
    };
    credentialListener = receive;
    const onBlur = () => { if (pending) leftWindow = true; };
    const onFocus = () => {
      if (pending && leftWindow) {
        window.clearTimeout(timeout);
        timeout = window.setTimeout(() => {
          if (pending) {
            clearPending();
            onError('Google sign-in was closed or failed. Please try again.');
          }
        }, 1000);
      }
    };
    window.addEventListener('blur', onBlur);
    window.addEventListener('focus', onFocus);
    let identity: GoogleIdentity | undefined;
    const render = () => {
      if (!identity || !container.current || disposed) return;
      const target = container.current;
      const width = Math.min(400, Math.floor(target.clientWidth));
      if (width < 200) return;
      target.replaceChildren();
      identity.accounts.id.renderButton(target, {
        type: 'standard', theme: document.documentElement.dataset.theme === 'dark' ? 'outline_dark' : 'outline',
        size: 'large', shape: 'pill', text: 'continue_with', width: String(width), locale: 'en',
        click_listener: () => {
          onError('');
          clearPending();
          pending = true;
          timeout = window.setTimeout(() => {
            if (pending) {
              clearPending();
              onError('Google sign-in did not finish. Please try again.');
            }
          }, 120000);
        },
      });
    };
    const resize = new ResizeObserver(render);
    if (container.current) resize.observe(container.current);
    const theme = new MutationObserver(render);
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    setFailed(false);
    void loadGoogle().then((google) => {
      if (disposed) return;
      identity = google;
      if (initializedClient !== clientId) {
        google.accounts.id.initialize({
          client_id: clientId, ux_mode: 'popup',
          callback: (response) => credentialListener?.(response.credential),
        });
        initializedClient = clientId;
      }
      render();
    }).catch(() => {
      if (!disposed) {
        setFailed(true);
        onError('Google sign-in could not load. Please try again.');
      }
    });
    return () => {
      disposed = true;
      clearPending();
      if (credentialListener === receive) credentialListener = undefined;
      resize.disconnect();
      theme.disconnect();
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('focus', onFocus);
    };
  }, [clientId, onCredential, onError, retry]);

  return (
    <div className="google-signin-container">
      <div ref={container} className="google-signin-button" />
      {failed && <button type="button" className="btn btn-secondary" onClick={() => setRetry((value) => value + 1)}>Retry Google sign-in</button>}
    </div>
  );
}
