'use client';

import { ReactNode } from 'react';
import type { QuizQuestion } from '@edupulse/quiz';
import { Badge } from '../ui/common/badge';
import { Card, CardContent, CardFooter, CardHeader } from '../ui/common/card';
import { Skeleton } from '../ui/common/skeleton';

interface Props {
  question: QuizQuestion;
  children?: ReactNode;
  footer?: ReactNode;
}

export function QuestionCard({ question, children, footer }: Props) {
  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap gap-2">
          <Badge variant="outline">
            {question.intensity === null ? 'Unranked' : `Intensity ${question.intensity}`}
          </Badge>
          {question.tags.map((tag) => (
            <Badge key={tag} variant="secondary">{tag}</Badge>
          ))}
        </div>
        <h2 id="question" className="text-base font-medium break-words whitespace-pre-wrap">{question.text}</h2>
      </CardHeader>
      <CardContent className="space-y-4">{children}</CardContent>
      {footer && <CardFooter className="flex-wrap gap-2">{footer}</CardFooter>}
    </Card>
  );
}

export function QuestionCardSkeleton() {
  return (
    <div role="status" aria-label="Loading the question" className="space-y-4">
      <Skeleton className="h-6 w-2/3" />
      <Skeleton className="h-40 w-full" />
    </div>
  );
}

export default QuestionCard;
