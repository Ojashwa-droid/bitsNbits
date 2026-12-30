/** Replace this single invite check with a backend decision when authentication is available. */
export function checkInvite(email?: string): { invited: false; email?: string } {
  return { invited: false, email };
}

/** Display-only claim extraction. This does not verify the token or grant access. */
export function readGoogleEmail(credential: string): string | undefined {
  try {
    const payload = credential.split('.')[1];
    if (!payload) return undefined;
    const base64 = payload.replace(/-/g, '+').replace(/_/g, '/');
    const claims: unknown = JSON.parse(atob(base64));
    if (claims && typeof claims === 'object' && 'email' in claims && typeof claims.email === 'string') {
      return claims.email;
    }
  } catch {
    // An unreadable credential still receives the invite-only response.
  }
  return undefined;
}
