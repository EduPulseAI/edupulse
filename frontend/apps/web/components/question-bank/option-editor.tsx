'use client';

import { useState } from 'react';
import { useGetOptions, type BankQuestion, type SearchQuestionsRequest } from '@edupulse/question-bank';
import { ErrorNotice } from '../quiz/error-notice';
import { Badge } from '../ui/common/badge';
import { Button } from '../ui/common/button';
import { Skeleton } from '../ui/common/skeleton';
import { OptionsForm } from './options-form';
import { QuestionSearch } from './question-search';

/** Find a question, then write its options. Going back keeps the search. */
export function OptionEditor() {
  const [search, setSearch] = useState<SearchQuestionsRequest>({ page: 0 });
  const [question, setQuestion] = useState<BankQuestion>();
  const [saved, setSaved] = useState(false);

  if (question) {
    return (
      <QuestionOptions
        question={question}
        onBack={() => setQuestion(undefined)}
        onSaved={() => {
          setQuestion(undefined);
          setSaved(true);
        }}
      />
    );
  }

  return (
    <>
      <p role="status" className="text-sm empty:hidden">{saved && 'Options saved.'}</p>
      <QuestionSearch
        search={search}
        onSearch={(changed) => {
          setSaved(false);
          setSearch(changed);
        }}
        onSelect={(selected) => {
          setSaved(false);
          setQuestion(selected);
        }}
      />
    </>
  );
}

interface Props {
  question: BankQuestion;
  onBack: () => void;
  onSaved: () => void;
}

function QuestionOptions({ question, onBack, onSaved }: Props) {
  const { id: questionId, version } = question;
  const options = useGetOptions({ questionId, version }, { enabled: question.hasOptions });

  return (
    <div className="space-y-4">
      <Button variant="outline" onClick={onBack}>Back to questions</Button>
      <h2 className="text-base font-medium break-words whitespace-pre-wrap">{question.text}</h2>
      <div className="flex flex-wrap gap-2">
        {question.tags.map((tag) => (
          <Badge key={tag} variant="secondary">{tag}</Badge>
        ))}
      </div>
      {options.error ? (
        <ErrorNotice error={options.error} onRetry={() => options.refetch()} />
      ) : question.hasOptions && !options.data ? (
        <Skeleton role="status" aria-label="Loading the options" className="h-60 w-full" />
      ) : (
        <OptionsForm questionId={questionId} version={version} current={options.data} onSaved={onSaved} />
      )}
    </div>
  );
}

export default OptionEditor;
