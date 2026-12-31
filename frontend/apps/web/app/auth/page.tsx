import type { Metadata } from 'next';
import { auth, signIn, signOut } from '@feature/auth/server';
import SignInCard from '../../components/sign-in-card';

export const metadata: Metadata = { title: 'Sign in' };

interface Props {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}

async function AuthPage(props: Props) {
  const [session, params] = await Promise.all([auth(), props.searchParams]);
  const error = typeof params.error === 'string' ? params.error : session?.error;
  const callbackUrl = typeof params.callbackUrl === 'string' ? params.callbackUrl : '/quiz';

  async function signInAction() {
    'use server';
    // After an error, ask again who is signing in, so they can switch accounts.
    // Auth.js only follows callbackUrl within this site.
    await signIn('auth0', { redirectTo: callbackUrl }, error ? { prompt: 'login' } : undefined);
  }

  async function signOutAction() {
    'use server';
    await signOut();
  }

  return (
    <main className="flex min-h-svh items-center justify-center p-4">
      <SignInCard
        user={session?.error ? undefined : session?.user}
        error={error}
        signInAction={signInAction}
        signOutAction={signOutAction}
      />
    </main>
  );
}

export default AuthPage;
