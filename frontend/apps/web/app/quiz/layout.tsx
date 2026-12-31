import { ReactNode } from 'react';
import Link from 'next/link';
import { auth, signOut } from '@feature/auth/server';
import { Button } from '../../components/ui/common/button';
import { PROJECT_NAME } from '../../lib/constants/metadata';

interface Props {
  children: ReactNode;
}

/** Signed-in pages: proxy.ts sends everyone else to /auth */
async function QuizLayout(props: Props) {
  const session = await auth();

  async function signOutAction() {
    'use server';
    await signOut();
  }

  return (
    <>
      <header className="border-b">
        <div className="mx-auto flex max-w-3xl flex-wrap items-center gap-x-4 gap-y-2 p-4 text-sm">
          <Link href="/quiz" className="font-semibold">{PROJECT_NAME}</Link>
          <nav className="flex flex-1 gap-4 text-muted-foreground">
            <Link href="/quiz" className="hover:text-foreground">Topics</Link>
            <Link href="/quiz/prep" className="hover:text-foreground">Prep</Link>
            {session?.user.permissions.includes('options:write') && (
              <Link href="/quiz/questions" className="hover:text-foreground">Questions</Link>
            )}
          </nav>
          <form action={signOutAction}>
            <Button type="submit" variant="ghost">Sign out</Button>
          </form>
        </div>
      </header>
      <main className="mx-auto max-w-3xl space-y-6 p-4">{props.children}</main>
    </>
  );
}

export default QuizLayout;
