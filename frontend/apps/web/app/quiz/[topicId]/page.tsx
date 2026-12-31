import type { Metadata } from 'next';
import QuizSession from '../../../components/quiz/quiz-session';

export const metadata: Metadata = { title: 'Quiz' };

interface Props {
  params: Promise<{ topicId: string }>;
}

async function TopicPage(props: Props) {
  const { topicId } = await props.params;

  return (
    <>
      <h1 className="text-xl font-semibold">Quiz</h1>
      <QuizSession topicId={topicId} />
    </>
  );
}

export default TopicPage;
