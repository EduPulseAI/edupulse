'use client';

import Link from 'next/link';
import { useGetTopics } from '@edupulse/quiz';
import { Badge } from '../ui/common/badge';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/common/card';
import { Skeleton } from '../ui/common/skeleton';
import { ErrorNotice } from './error-notice';

/** quiz-service sends 10 a page unless asked for more */
const PAGE_SIZE = 200;

export function TopicList() {
  const topics = useGetTopics({ size: PAGE_SIZE });

  if (topics.isPending) {
    return <Skeleton role="status" aria-label="Loading topics" className="h-40 w-full" />;
  }
  if (topics.error) return <ErrorNotice error={topics.error} onRetry={() => topics.refetch()} />;
  if (!topics.data.content.length) return <p className="text-muted-foreground">There are no topics yet.</p>;

  return (
    <ul className="grid gap-4 sm:grid-cols-2">
      {topics.data.content.map((topic) => (
        <li key={topic.id}>
          <Link href={`/quiz/${topic.id}`} className="block h-full focus-visible:outline-2">
            <Card className="h-full transition-colors hover:bg-muted">
              <CardHeader>
                <CardTitle>{topic.skill}</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-2">
                {topic.tagLabels.map((tag) => (
                  <Badge key={tag} variant="secondary">{tag}</Badge>
                ))}
              </CardContent>
            </Card>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export default TopicList;
