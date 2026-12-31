import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { auth } from '@feature/auth/server';
import OptionEditor from '../../../components/question-bank/option-editor';

export const metadata: Metadata = { title: 'Questions' };

async function QuestionsPage() {
  const session = await auth();
  // quiz-service checks this too
  if (!session?.user.permissions.includes('options:write')) notFound();

  return (
    <>
      <h1 className="text-xl font-semibold">Questions</h1>
      <OptionEditor />
    </>
  );
}

export default QuestionsPage;
