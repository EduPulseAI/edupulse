import type { Metadata } from 'next';
import PrepSession from '../../../components/quiz/prep-session';

export const metadata: Metadata = { title: 'Prep' };

function QuizPrepPage() {
  return (
    <>
      <h1 className="text-xl font-semibold">Interview prep</h1>
      <PrepSession />
    </>
  );
}

export default QuizPrepPage;
