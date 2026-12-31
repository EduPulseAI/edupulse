import type { JWT } from 'next-auth/jwt';
import { permissionsOf, refresh, RefreshRefusedError, type Auth0Tokens } from './auth0';

/** Refresh this long before the access token expires, to absorb clock skew */
export const REFRESH_SKEW_MS = 30_000;

/** Token fields for the JWT from an Auth0 response */
export function toTokenFields(tokens: Auth0Tokens, previousRefreshToken?: string) {
  return {
    accessToken: tokens.accessToken,
    // Auth0 only returns a refresh token here when rotation is on
    refreshToken: tokens.refreshToken ?? previousRefreshToken,
    accessTokenExpires: Date.now() + tokens.expiresIn * 1000,
    permissions: permissionsOf(tokens.accessToken),
  };
}

export function isAccessTokenValid(token: JWT): boolean {
  return !!token.accessToken && !!token.accessTokenExpires && Date.now() < token.accessTokenExpires - REFRESH_SKEW_MS;
}

type RefreshResult = ReturnType<typeof toTokenFields>;

/**
 * Refreshes keyed by the refresh token they used: in-flight ones, then the
 * result until its access token needs refreshing again.
 *
 * The same refresh token often reaches the server more than once: concurrent
 * requests, and requests whose refreshed cookie was never saved (auth() in a
 * server component can't set cookies, and a request's server components
 * still see the cookie the proxy just replaced). Reusing the result means
 * Auth0 only sees each refresh token once, which matters with rotation on:
 * it revokes the session when an old token is used again.
 *
 * On globalThis because Next.js bundles the proxy apart from the routes, so
 * each has its own copy of this module.
 *
 * Per server instance: with several instances, set a rotation overlap period
 * in Auth0 too.
 */
const refreshes: Map<string, { result: Promise<RefreshResult>; expires: number }> = ((
  globalThis as Record<symbol, unknown>
)[Symbol.for('edupulse.auth.refreshes')] ??= new Map()) as never;

function pruneRefreshes() {
  const now = Date.now();
  for (const [key, entry] of refreshes) {
    if (entry.expires <= now) refreshes.delete(key);
  }
}

/**
 * The token with a refreshed access token. When Auth0 refuses, the tokens are
 * cleared and `error` is set: the user has to sign in again. When Auth0 can't
 * be reached the token comes back unchanged, so the next request tries again.
 */
export async function refreshAccessToken(token: JWT): Promise<JWT> {
  const refreshToken = token.refreshToken;
  if (!refreshToken) return failed(token);

  pruneRefreshes();
  let entry = refreshes.get(refreshToken);
  if (!entry) {
    const result = refresh(refreshToken).then((tokens) => toTokenFields(tokens, refreshToken));
    entry = { result, expires: Number.POSITIVE_INFINITY };
    refreshes.set(refreshToken, entry);
    const current = entry;
    result.then(
      (fields) => {
        current.expires = fields.accessTokenExpires - REFRESH_SKEW_MS;
      },
      () => refreshes.delete(refreshToken)
    );
  }

  try {
    return { ...token, ...(await entry.result), error: undefined };
  } catch (error) {
    console.error('[auth] Token refresh failed', error);
    return error instanceof RefreshRefusedError ? failed(token) : token;
  }
}

function failed(token: JWT): JWT {
  return {
    ...token,
    accessToken: undefined,
    refreshToken: undefined,
    accessTokenExpires: undefined,
    permissions: undefined,
    error: 'RefreshTokenError',
  };
}
