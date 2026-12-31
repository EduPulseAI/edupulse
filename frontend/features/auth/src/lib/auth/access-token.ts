import 'server-only';

import { getToken } from 'next-auth/jwt';
import { headers } from 'next/headers';
import { isAccessTokenValid, refreshAccessToken } from './tokens';

const SESSION_COOKIE = 'authjs.session-token';
const SECURE_SESSION_COOKIE = `__Secure-${SESSION_COOKIE}`;

/**
 * The signed-in user's Auth0 access token for the EduPulse API, or undefined
 * when signed out. Server-only (server components, server actions, route
 * handlers): the token never reaches the browser.
 *
 * Reads the encrypted session cookie directly, and refreshes an expired
 * token the same way the jwt callback does (sharing its refresh), since
 * server components can't save a refreshed cookie.
 *
 * @example
 * // lib/config/client.ts
 * onAuthenticated: async (config) => {
 *   const token = await getAccessToken();
 *   if (token) config.headers.Authorization = `Bearer ${token}`;
 * },
 */
export async function getAccessToken(): Promise<string | undefined> {
  const requestHeaders = await headers();
  // Over https Auth.js uses the __Secure- cookie name, which is also the salt
  const secureCookie = (requestHeaders.get('cookie') ?? '').includes(SECURE_SESSION_COOKIE);

  const token = await getToken({
    req: { headers: new Headers(requestHeaders) },
    secret: process.env.AUTH_SECRET,
    secureCookie,
  });
  if (!token || token.error) return undefined;
  if (isAccessTokenValid(token)) return token.accessToken;

  const refreshed = await refreshAccessToken(token);
  return isAccessTokenValid(refreshed) ? refreshed.accessToken : undefined;
}
