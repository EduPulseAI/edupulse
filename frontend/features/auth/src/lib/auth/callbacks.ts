import type { NextAuthConfig } from 'next-auth';
import { isAccessTokenValid, refreshAccessToken, toTokenFields } from './tokens';

type Callbacks = NonNullable<NextAuthConfig['callbacks']>;

/**
 * Runs on sign-in and whenever the session is read. The returned token is
 * stored encrypted in the session cookie (AUTH_SECRET) and never sent to
 * the browser as-is: the session callback decides what is.
 */
export const jwt: Callbacks['jwt'] = async ({ token, account, trigger }) => {
  // Only set at sign-in
  if (account) {
    if (!account.access_token) return null;
    const signedIn = {
      ...token,
      // The Auth0 subject. Auth.js puts a random ID in token.sub instead
      sub: account.providerAccountId,
      ...toTokenFields({
        accessToken: account.access_token,
        refreshToken: account.refresh_token,
        expiresIn: account.expires_in ?? 0,
      }),
      error: undefined,
    };
    // On someone's first sign-in the login action gives them a role, which may
    // be too late for the token of that same sign-in. A new token has it.
    if (!signedIn.permissions.length && signedIn.refreshToken) {
      const refreshed = await refreshAccessToken(signedIn);
      return refreshed.error ? signedIn : refreshed;
    }
    return signedIn;
  }

  if (trigger === 'update') {
    // useSession().update(data) passes client-controlled `session` data here.
    // Never copy it into the token as-is: whitelist the fields users may
    // change themselves (e.g. `name`), and never the permissions or tokens.
  }

  // A failed refresh stays failed until the user signs in again
  if (token.error) return token;

  if (isAccessTokenValid(token)) return token;

  return refreshAccessToken(token);
};

/**
 * What the browser sees (useSession(), /api/auth/session). Keep the
 * tokens out: server code reads them with getAccessToken().
 */
export const session: Callbacks['session'] = async ({ session, token }) => {
  if (token.sub) session.user.id = token.sub;
  session.user.permissions = token.permissions ?? [];
  if (token.error) session.error = token.error;
  return session;
};

export const redirect: Callbacks['redirect'] = async ({ url, baseUrl }) => {
  // Allows relative callback URLs
  if (url.startsWith('/')) return `${baseUrl}${url}`;
  // Allows callback URLs on the same origin
  try {
    if (new URL(url).origin === baseUrl) return url;
  } catch {
    // Malformed URL: fall back to the base URL
  }
  return baseUrl;
};

/**
 * Route protection in the proxy (proxy.ts / middleware.ts). It only covers
 * the routes the proxy matches: server actions, route handlers and data
 * access must still check auth() themselves.
 */
export const authorized: Callbacks['authorized'] = ({ auth }) => {
  return !!auth?.user && !auth.error;
};
