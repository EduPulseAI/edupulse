# auth

Sign-in with Auth0 through Auth.js. The Auth0 side is set up in `infra/auth0/README.md`; the app reads `AUTH_AUTH0_ID`, `AUTH_AUTH0_SECRET`, `AUTH_AUTH0_ISSUER` and `AUTH_AUTH0_AUDIENCE` (`apps/web/.env.example`).

| Import from `@feature/auth/server` | Use |
|---|---|
| `auth()` | The session. `session.user.id` is the Auth0 subject, `session.user.permissions` decides what to show |
| `signIn('auth0')`, `signOut()` | Call from a server action. `signOut()` ends the Auth0 session too |
| `getAccessToken()` | The token for the EduPulse API, refreshed when needed |

## Calling the API from another feature

Features never sign in themselves. Generate a client with `npx nx g next-feature:client-config -p <feature>` and attach the token:

```ts
// features/<feature>/src/lib/config/client.ts
import { getAccessToken } from '@feature/auth/server';

export const api = new ApiClient({
  baseURL: QUIZ_API_URL,
  userAgent: 'quiz',
  onAuthenticated: async (config) => {
    const token = await getAccessToken();
    if (token) config.headers.Authorization = `Bearer ${token}`;
  },
});
```

Leave `enableRefreshToken` off: `getAccessToken()` already refreshes. The token stays on the server, so browser components call a server action or route handler. The services check permissions themselves; checking them here only hides what would fail.

Add `@feature/auth` to the feature's `package.json` too, or its build bundles a copy of this library.

## Tests

`npx nx test auth`
