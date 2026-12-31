import { AUTH_AUTH0_ID, AUTH_AUTH0_ISSUER, AUTH_AUTH0_SECRET } from '../config/env';
import type { Permission } from '../types/next-auth';

/** Calls to the Auth0 tenant that Auth.js doesn't make itself. Server only. */

const TIMEOUT_MS = 10_000;

export interface Auth0Tokens {
  accessToken: string;
  /** Only when Auth0 rotates refresh tokens */
  refreshToken?: string;
  /** Access token lifetime in seconds */
  expiresIn: number;
}

/** Auth0 answered and said no: the user has to sign in again */
export class RefreshRefusedError extends Error {}

/**
 * Exchange a refresh token for new tokens. Throws RefreshRefusedError when
 * Auth0 refuses it (expired, revoked, or the login action denied access), and
 * any other error when Auth0 couldn't answer, which is worth trying again.
 */
export async function refresh(refreshToken: string): Promise<Auth0Tokens> {
  const response = await fetch(tenantUrl('oauth/token'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'refresh_token',
      client_id: AUTH_AUTH0_ID,
      client_secret: AUTH_AUTH0_SECRET,
      refresh_token: refreshToken,
    }),
    cache: 'no-store',
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });

  if (!response.ok) {
    const { error } = await response.json().catch(() => ({ error: undefined }));
    const message = `Auth0 answered ${response.status}${error ? ` (${error})` : ''}`;
    if (response.status >= 500 || response.status === 429) throw new Error(message);
    throw new RefreshRefusedError(message);
  }

  const tokens = await response.json();
  return {
    accessToken: tokens.access_token,
    refreshToken: tokens.refresh_token,
    expiresIn: tokens.expires_in,
  };
}

/**
 * The permissions Auth0 put in an access token. Only for deciding what to
 * show: the token isn't verified here, and services check it themselves.
 */
export function permissionsOf(accessToken: string): Permission[] {
  try {
    const claims = JSON.parse(Buffer.from(accessToken.split('.')[1], 'base64url').toString());
    return Array.isArray(claims.permissions) ? claims.permissions : [];
  } catch {
    return []; // Not a JWT: Auth0 issues those only when the audience is set
  }
}

/**
 * Where to send the browser to end its Auth0 session too. `returnTo` must be
 * one of the application's Allowed Logout URLs, exactly.
 */
export function logoutUrl(returnTo?: string): string {
  const url = tenantUrl('v2/logout');
  url.searchParams.set('client_id', AUTH_AUTH0_ID);
  if (returnTo) url.searchParams.set('returnTo', returnTo);
  return url.href;
}

/** The issuer works with or without its trailing slash */
function tenantUrl(path: string): URL {
  return new URL(path, AUTH_AUTH0_ISSUER.replace(/\/*$/, '/'));
}
