'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  useCompleteSession,
  useGetNextQuestion,
  useRateQuestion,
  useStartSession,
  type QuizQuestion,
} from '@edupulse/quiz';
import { Button } from '../ui/common/button';
import { ErrorNotice } from './error-notice';
import { QuestionCard, QuestionCardSkeleton } from './question-card';

const RATINGS = [
  { rating: 1, label: 'Could not answer' },
  { rating: 2, label: 'Struggled' },
  { rating: 3, label: 'Partly' },
  { rating: 4, label: 'Mostly' },
  { rating: 5, label: 'Confident' },
];

export function PrepSession() {
  const start = useStartSession({ mode: 'PREP' });
  const next = useGetNextQuestion();
  const rate = useRateQuestion();
  const complete = useCompleteSession();
  const [nextQuestion, setNextQuestion] = useState<QuizQuestion>();

  if (start.isPending) return <QuestionCardSkeleton />;
  if (start.error) return <ErrorNotice error={start.error} onRetry={() => start.refetch()} />;

  const { sessionId } = start.data;
  const question = nextQuestion ?? start.data.question;
  const busy = next.isPending || rate.isPending || complete.isPending;

  if (complete.isSuccess) {
    return (
      <div className="space-y-4">
        <p>You have rated every question on your prep list.</p>
        <Button asChild>
          <Link href="/quiz">Back to topics</Link>
        </Button>
      </div>
    );
  }

  const askNext = () =>
    next.mutate(
      { sessionId },
      {
        onSuccess: (asked) => {
          // Every question is rated. Left open, the next visit would resume on the last one.
          if (!asked) return complete.mutate({ sessionId });
          setNextQuestion(asked);
          rate.reset();
        },
      }
    );

  return (
    <QuestionCard
      question={question}
      footer={
        <Button variant="outline" onClick={askNext} disabled={busy}>
          {/* Rated, but the next question did not load */}
          {rate.isSuccess ? 'Continue' : 'Skip for now'}
        </Button>
      }
    >
      <p className="text-sm text-muted-foreground">Answer out loud, then rate how well you did.</p>
      <div role="group" aria-label="How well could you answer?" className="grid gap-2 sm:grid-cols-5">
        {RATINGS.map(({ rating, label }) => (
          <Button
            key={rating}
            variant="secondary"
            disabled={busy || rate.isSuccess}
            onClick={() => rate.mutate({ sessionId, questionId: question.id, rating }, { onSuccess: askNext })}
          >
            {rating}. {label}
          </Button>
        ))}
      </div>
      <ErrorNotice error={rate.error ?? next.error ?? complete.error} />
    </QuestionCard>
  );
}

export default PrepSession;
