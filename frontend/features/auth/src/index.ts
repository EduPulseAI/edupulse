// Client-safe entry: types only. The NextAuth instance, its config and
// getAccessToken() are server code, exported from server.ts.
export type { AuthError, JWT, Permission, Session, User } from './lib/types/next-auth';
