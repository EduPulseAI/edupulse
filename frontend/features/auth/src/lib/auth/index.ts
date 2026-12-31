import NextAuth, { NextAuthResult } from 'next-auth';
import Auth0 from 'next-auth/providers/auth0';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { authConfig } from './auth.config';
import { logoutUrl } from './auth0';
import { AUTH_AUTH0_AUDIENCE } from "../config/env";

const nextAuth: NextAuthResult = NextAuth({
  ...authConfig,
  providers: [
    // Reads AUTH_AUTH0_ID, AUTH_AUTH0_SECRET and AUTH_AUTH0_ISSUER. Which login
    // options people see (GitHub only) is set on the Auth0 application.
    Auth0({
      authorization: {
        params: {
          // Without the audience Auth0 issues a token the services can't read
          audience: AUTH_AUTH0_AUDIENCE,
          // offline_access: return a refresh token
          scope: 'openid profile email offline_access',
        },
      },
    }),
  ],
});

export const auth: NextAuthResult['auth'] = nextAuth.auth;
export const handlers: NextAuthResult['handlers'] = nextAuth.handlers;
export const signIn: NextAuthResult['signIn'] = nextAuth.signIn;

/**
 * Sign out of the app and of Auth0, then return to the home page. Call it
 * from a server action. Ending only the app's session would sign the same
 * person straight back in at the next sign-in, without asking.
 */
export async function signOut(): Promise<never> {
  await nextAuth.signOut({ redirect: false });
  // Browsers always send Origin with a server action. Auth0 checks it against
  // the Allowed Logout URLs.
  redirect(logoutUrl((await headers()).get('origin') ?? undefined));
}
