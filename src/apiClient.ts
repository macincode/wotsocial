/**
 * The single place the browser talks to the API.
 *
 * Every request carries the session token, and a rejected token signs the user
 * out once rather than leaving four separate callers to notice independently.
 */
import { auth } from './auth';

export const authHeaders = (extra: Record<string, string> = {}): Record<string, string> => {
  const token = auth.getToken();
  return token ? { ...extra, Authorization: `Bearer ${token}` } : { ...extra };
};

/**
 * `fetch` with the session attached.
 *
 * A WotSocial 401 (missing or invalid session) clears the local session so
 * the user is sent back to sign-in. Platform 401s from Meta or Instagram
 * stay on the page as integration errors.
 */
export const authFetch = async (input: string, init: RequestInit = {}): Promise<Response> => {
  const res = await fetch(input, {
    ...init,
    headers: authHeaders((init.headers as Record<string, string>) || {})
  });

  if (res.status === 401) {
    // Meta and Instagram also return 401 when their own tokens expire.
    // Those are integration failures, not a WotSocial sign-out.
    const body = await res.clone().json().catch(() => ({} as { details?: { code?: string } }));
    const code = body?.details?.code;
    if (code === 'UNAUTHENTICATED' || code === 'SESSION_INVALID') {
      auth.handleUnauthorized();
    }
  }
  return res;
};
