'use client';

import { type FormEvent } from 'react';
import { useSearchQuestions, type BankQuestion, type SearchQuestionsRequest } from '@edupulse/question-bank';
import { ErrorNotice } from '../quiz/error-notice';
import { Badge } from '../ui/common/badge';
import { Button } from '../ui/common/button';
import { Input } from '../ui/common/input';
import { Label } from '../ui/common/label';
import { Skeleton } from '../ui/common/skeleton';

interface Props {
  search: SearchQuestionsRequest;
  onSearch: (search: SearchQuestionsRequest) => void;
  onSelect: (question: BankQuestion) => void;
}

export function QuestionSearch({ search, onSearch, onSelect }: Props) {
  const questions = useSearchQuestions(search);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const tags = String(form.get('tags')).split(',').map((tag) => tag.trim()).filter(Boolean);
    onSearch({ q: String(form.get('q')).trim() || undefined, tags: tags.length ? tags : undefined, page: 0 });
  };

  return (
    <div className="space-y-4">
      <form role="search" onSubmit={submit} className="grid items-end gap-3 sm:grid-cols-[1fr_1fr_auto]">
        <div className="space-y-2">
          <Label htmlFor="q">Text</Label>
          <Input id="q" name="q" type="search" maxLength={200} defaultValue={search.q} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="tags">Tags, separated by commas</Label>
          <Input id="tags" name="tags" placeholder="java, kafka" defaultValue={search.tags?.join(', ')} />
        </div>
        <Button type="submit">Search</Button>
      </form>
      {questions.error ? (
        <ErrorNotice error={questions.error} onRetry={() => questions.refetch()} />
      ) : !questions.data ? (
        <Skeleton role="status" aria-label="Loading questions" className="h-60 w-full" />
      ) : (
        <Results
          {...questions.data}
          busy={questions.isPlaceholderData}
          onPage={(page) => onSearch({ ...search, page })}
          onSelect={onSelect}
        />
      )}
    </div>
  );
}

interface ResultsProps {
  items: BankQuestion[];
  page: number;
  size: number;
  total: number;
  /** Still showing the previous search */
  busy: boolean;
  onPage: (page: number) => void;
  onSelect: (question: BankQuestion) => void;
}

function Results({ items, page, size, total, busy, onPage, onSelect }: ResultsProps) {
  const pages = Math.max(1, Math.ceil(total / size));

  return (
    <div aria-busy={busy} className={busy ? 'space-y-4 opacity-50' : 'space-y-4'}>
      <p aria-live="polite" className="text-sm text-muted-foreground">
        {total === 0 ? 'No questions found.' : `${total} ${total === 1 ? 'question' : 'questions'}`}
      </p>
      <ul className="space-y-3">
        {items.map((question) => (
          <li key={question.id} className="flex flex-wrap items-start gap-3 border p-3">
            <div className="min-w-0 flex-1 space-y-2">
              <p id={`question-${question.id}`} className="line-clamp-3 text-sm break-words whitespace-pre-wrap">
                {question.text}
              </p>
              <div className="flex flex-wrap gap-2">
                <Badge variant={question.hasOptions ? 'default' : 'outline'}>
                  {question.hasOptions ? 'Has options' : 'Needs options'}
                </Badge>
                {question.tags.map((tag) => (
                  <Badge key={tag} variant="secondary">{tag}</Badge>
                ))}
              </div>
            </div>
            <Button
              variant="outline"
              aria-describedby={`question-${question.id}`}
              disabled={busy}
              onClick={() => onSelect(question)}
            >
              {question.hasOptions ? 'Edit options' : 'Write options'}
            </Button>
          </li>
        ))}
      </ul>
      {(pages > 1 || page > 0) && (
        <nav aria-label="Pages" className="flex items-center gap-3 text-sm">
          <Button variant="outline" disabled={busy || page === 0} onClick={() => onPage(page - 1)}>Previous</Button>
          <span>Page {page + 1} of {pages}</span>
          <Button variant="outline" disabled={busy || page + 1 >= pages} onClick={() => onPage(page + 1)}>Next</Button>
        </nav>
      )}
    </div>
  );
}

export default QuestionSearch;
