import type { Metadata } from 'next';
import TopicList from '../../components/quiz/topic-list';

export const metadata: Metadata = { title: 'Topics' };

function QuizPage() {
  return (
    <>
      <h1 className="text-xl font-semibold">Choose a topic</h1>
      <TopicList />
    </>
  );
}

export default QuizPage;
