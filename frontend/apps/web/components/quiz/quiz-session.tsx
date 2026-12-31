'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  useCompleteSession,
  useGetNextQuestion,
  useStartSession,
  useSubmitAnswer,
  type QuizQuestion,
} from '@edupulse/quiz';
import { Button } from '../ui/common/button';
import { Label } from '../ui/common/label';
import { RadioGroup, RadioGroupItem } from '../ui/common/radio-group';
import { ErrorNotice } from './error-notice';
import { QuestionCard, QuestionCardSkeleton } from './question-card';

interface Props {
  topicId: string;
}

export function QuizSession({ topicId }: Props) {
  const start = useStartSession({ topicId });
  const next = useGetNextQuestion();
  const submit = useSubmitAnswer();
  const complete = useCompleteSession();
  const [nextQuestion, setNextQuestion] = useState<QuizQuestion>();
  const [choiceId, setChoiceId] = useState('');
  const [score, setScore] = useState({ correct: 0, answered: 0 });

  if (start.isPending) return <QuestionCardSkeleton />;
  if (start.error) return <ErrorNotice error={start.error} onRetry={() => start.refetch()} />;

  const { sessionId } = start.data;
  const question = nextQuestion ?? start.data.question;
  const result = submit.data;
  const busy = next.isPending || submit.isPending || complete.isPending;

  if (complete.isSuccess) {
    return (
      <div className="space-y-4">
        <p>
          Quiz finished. You got {score.correct} of {score.answered} right.
        </p>
        <Button asChild>
          <Link href="/quiz">Back to topics</Link>
        </Button>
      </div>
    );
  }

  const submitAnswer = () =>
    submit.mutate(
      { sessionId, answerId: choiceId },
      {
        onSuccess: ({ isCorrect }) =>
          setScore(({ correct, answered }) => ({ correct: correct + (isCorrect ? 1 : 0), answered: answered + 1 })),
      }
    );

  const askNext = () =>
    next.mutate(
      { sessionId },
      {
        onSuccess: (asked) => {
          if (!asked) return;
          setNextQuestion(asked);
          setChoiceId('');
          submit.reset();
        },
      }
    );

  return (
    <QuestionCard
      question={question}
      footer={
        <>
          {result ? (
            <Button onClick={askNext} disabled={busy}>Next question</Button>
          ) : (
            <Button onClick={submitAnswer} disabled={busy || !choiceId}>Submit answer</Button>
          )}
          <Button variant="outline" onClick={() => complete.mutate({ sessionId })} disabled={busy}>
            Finish quiz
          </Button>
          <span className="ml-auto text-sm text-muted-foreground">
            {score.correct} of {score.answered} right
          </span>
        </>
      }
    >
      <RadioGroup
        aria-labelledby="question"
        value={choiceId}
        onValueChange={setChoiceId}
        disabled={busy || !!result}
      >
        {question.choices.map((choice) => (
          <Label key={choice.choiceId} className="items-start border p-3 text-sm leading-normal">
            <RadioGroupItem value={choice.choiceId} className="mt-0.5" />
            <span className="flex-1 break-words whitespace-pre-wrap">{choice.value}</span>
            {result?.correctAnswerId === choice.choiceId && <span className="font-medium">Correct answer</span>}
          </Label>
        ))}
      </RadioGroup>
      <div aria-live="polite">
        {result && (
          <div className="space-y-2 text-sm">
            <p className="font-semibold">{result.isCorrect ? 'Correct' : 'Not quite'}</p>
            {result.explanation && <p className="whitespace-pre-wrap">{result.explanation}</p>}
          </div>
        )}
      </div>
      <ErrorNotice error={submit.error ?? next.error ?? complete.error} />
    </QuestionCard>
  );
}

export default QuizSession;
