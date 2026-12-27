import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { getSession, signInWithGoogleMock, signOut as apiSignOut } from '../api/auth';
import type { AuthStatus, AuthUser } from '../types';

interface AuthContextValue {
  status: AuthStatus;
  user: AuthUser | null;
  signInWithGoogle: (options?: { invited?: boolean }) => Promise<AuthUser>;
  resetNotInvited: () => void;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [user, setUser] = useState<AuthUser | null>(null);

  useEffect(() => {
    let active = true;
    getSession()
      .then((sessionUser) => {
        if (!active) return;
        if (sessionUser && sessionUser.invited) {
          setUser(sessionUser);
          setStatus('authenticated');
        } else {
          setUser(null);
          setStatus('unauthenticated');
        }
      })
      .catch(() => {
        if (!active) return;
        setUser(null);
        setStatus('unauthenticated');
      });
    return () => {
      active = false;
    };
  }, []);

  const signInWithGoogle = useCallback(async (options?: { invited?: boolean }) => {
    const result = await signInWithGoogleMock(options);
    if (!result.invited) {
      setUser(result);
      setStatus('not_invited');
    } else {
      setUser(result);
      setStatus('authenticated');
    }
    return result;
  }, []);

  const resetNotInvited = useCallback(() => {
    setUser(null);
    setStatus('unauthenticated');
  }, []);

  const signOut = useCallback(async () => {
    await apiSignOut();
    setUser(null);
    setStatus('unauthenticated');
  }, []);

  return (
    <AuthContext.Provider value={{ status, user, signInWithGoogle, resetNotInvited, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider.');
  }
  return ctx;
}
