import type { DefaultSession, Session, User } from 'next-auth';
import type { DefaultJWT, JWT } from 'next-auth/jwt';

/** Set on the EduPulse API in Auth0. Roles only group these: check permissions, never role names. */
export type Permission = 'quiz:take' | 'options:read' | 'options:write';

/** Set on the session when Auth0 refused to refresh the tokens: sign in again */
export type AuthError = 'RefreshTokenError';

declare module 'next-auth' {
  /**
   * What the browser sees (useSession(), /api/auth/session).
   * Never add tokens here: read them on the server with getAccessToken().
   */
  interface Session extends DefaultSession {
    user: {
      /** The Auth0 subject, e.g. 'github|1234' */
      id: string;
      /** For deciding what to show; the services enforce them */
      permissions: Permission[];
      name?: string | null;
      email?: string | null;
      image?: string | null;
    };
    error?: AuthError;
  }
}

declare module 'next-auth/jwt' {
  /** Stored encrypted in the session cookie; server-side only */
  interface JWT extends DefaultJWT {
    permissions?: Permission[];
    accessToken?: string;
    refreshToken?: string;
    /** Epoch ms */
    accessTokenExpires?: number;
    error?: AuthError;
  }
}

export type { JWT, Session, User };
