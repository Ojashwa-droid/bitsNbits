import type { AuthUser } from '../types';
import { delay, readStorage, removeStorage, STORAGE_KEYS, writeStorage } from './client';
import { MOCK_INVITED_USER, MOCK_UNINVITED_USER } from './mockData';

/**
 * Auth API — swap with fetch('/api/auth/...') when connecting a real backend.
 * Keeps mock Google sign-in and invite-only gating completely out of components.
 */
export async function getSession(): Promise<AuthUser | null> {
  await delay(60);
  return readStorage<AuthUser | null>(STORAGE_KEYS.auth, null);
}

export async function signInWithGoogleMock(options?: { invited?: boolean }): Promise<AuthUser> {
  await delay(260);
  const isInvited = options?.invited !== false;
  if (!isInvited) {
    removeStorage(STORAGE_KEYS.auth);
    return { ...MOCK_UNINVITED_USER };
  }
  const user: AuthUser = { ...MOCK_INVITED_USER };
  writeStorage(STORAGE_KEYS.auth, user);
  return user;
}

export async function signOut(): Promise<void> {
  await delay(80);
  removeStorage(STORAGE_KEYS.auth);
}
