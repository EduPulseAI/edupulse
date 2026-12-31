import Link from 'next/link';
import { PROJECT_NAME } from '../lib/constants/metadata';
import { Button } from './ui/common/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from './ui/common/card';

interface Props {
  /** Set when signed in */
  user?: { name?: string | null; email?: string | null };
  /** An Auth.js error code, or the session's own error */
  error?: string;
  signInAction: () => Promise<void>;
  signOutAction: () => Promise<void>;
}

/** Codes Auth.js sends here: https://authjs.dev/reference/core/errors */
function errorMessage(error: string): string {
  switch (error) {
    case 'RefreshTokenError':
      return 'Your session has ended. Sign in again.';
    // Auth0 answers the same way when the login action refuses someone
    case 'AccessDenied':
    case 'OAuthCallbackError':
      return 'Sign-in was cancelled, or this account has no access. If you should have access, ask an administrator for a role.';
    default:
      return 'Sign-in did not work. Try again in a few minutes.';
  }
}

export function SignInCard({ user, error, signInAction, signOutAction }: Props) {
  if (user) {
    return (
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle>You are signed in</CardTitle>
          <CardDescription>{user.name ?? user.email}</CardDescription>
        </CardHeader>
        <CardFooter className="gap-2">
          <Button asChild>
            <Link href="/quiz">Continue</Link>
          </Button>
          <form action={signOutAction}>
            <Button type="submit" variant="outline">Sign out</Button>
          </form>
        </CardFooter>
      </Card>
    );
  }

  return (
    <Card className="w-full max-w-sm">
      <CardHeader>
        <CardTitle>Sign in to {PROJECT_NAME}</CardTitle>
        <CardDescription>Use the GitHub account you use at work.</CardDescription>
      </CardHeader>
      {error && (
        <CardContent>
          <p role="alert" className="text-destructive">{errorMessage(error)}</p>
        </CardContent>
      )}
      <CardFooter>
        <form action={signInAction} className="w-full">
          <Button type="submit" className="w-full">Continue with GitHub</Button>
        </form>
      </CardFooter>
    </Card>
  );
}

export default SignInCard;
