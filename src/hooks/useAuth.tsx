import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import type { AuthStatus, AuthUser } from '../types';

interface AuthContextValue {
  status: AuthStatus;
  user: AuthUser | null;
  developerSignIn: (() => Promise<void>) | undefined;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const developerSignIn = import.meta.env.DEV ? async () => {
    const { createDeveloperUser } = await import('../api/developerAuth');
    setUser(createDeveloperUser());
  } : undefined;
  const signOut = useCallback(async () => { setUser(null); }, []);

  return (
    <AuthContext.Provider value={{
      status: user ? 'authenticated' : 'unauthenticated',
      user,
      developerSignIn,
      signOut,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider.');
  return ctx;
}
