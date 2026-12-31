'use client';

import { useRef, useState, type FormEvent } from 'react';
import {
  MAX_OPTIONS,
  MIN_OPTIONS,
  useWriteOptions,
  writeOptionsSchema,
  type OptionSet,
} from '@edupulse/question-bank';
import { ErrorNotice } from '../quiz/error-notice';
import { Button } from '../ui/common/button';
import { Label } from '../ui/common/label';
import { RadioGroup, RadioGroupItem } from '../ui/common/radio-group';
import { Textarea } from '../ui/common/textarea';

const NEW_OPTIONS = 4;

interface Props {
  questionId: string;
  version: number;
  /** Null or left out when the question has none yet */
  current?: OptionSet | null;
  onSaved: () => void;
}

export function OptionsForm({ questionId, version, current, onSaved }: Props) {
  const write = useWriteOptions();
  const [options, setOptions] = useState(
    () => current?.options ?? Array.from({ length: NEW_OPTIONS }, (_, i) => ({ id: `new-${i}`, text: '' }))
  );
  const [correctId, setCorrectId] = useState(current?.correctOptionId ?? '');
  const [explanation, setExplanation] = useState(current?.explanation ?? '');
  const [problem, setProblem] = useState<string>();
  const added = useRef(NEW_OPTIONS);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const parsed = writeOptionsSchema.safeParse({
      questionId,
      version,
      options: options.map(({ id, text }) => ({ text, correct: id === correctId })),
      explanation: explanation.trim() || undefined,
    });
    setProblem(parsed.error?.issues[0].message);
    if (parsed.success) write.mutate(parsed.data, { onSuccess: onSaved });
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <p id="options-help" className="text-sm text-muted-foreground">
        Write {MIN_OPTIONS} to {MAX_OPTIONS} options and select the correct one. Students see them in a random order.
      </p>
      <RadioGroup aria-label="Correct option" value={correctId} onValueChange={setCorrectId} disabled={write.isPending}>
        {options.map(({ id, text }, index) => (
          <div key={id} className="flex items-start gap-3">
            <RadioGroupItem value={id} aria-label={`Option ${index + 1} is correct`} className="mt-2" />
            <Textarea
              aria-label={`Option ${index + 1}`}
              aria-describedby="options-help"
              rows={1}
              className="min-h-8 flex-1"
              value={text}
              disabled={write.isPending}
              onChange={(event) =>
                setOptions(options.map((option) => (option.id === id ? { id, text: event.target.value } : option)))
              }
            />
            <Button
              type="button"
              variant="ghost"
              aria-label={`Remove option ${index + 1}`}
              disabled={write.isPending || options.length <= MIN_OPTIONS}
              onClick={() => {
                setOptions(options.filter((option) => option.id !== id));
                if (id === correctId) setCorrectId('');
              }}
            >
              Remove
            </Button>
          </div>
        ))}
      </RadioGroup>
      <Button
        type="button"
        variant="outline"
        disabled={write.isPending || options.length >= MAX_OPTIONS}
        onClick={() => setOptions([...options, { id: `new-${added.current++}`, text: '' }])}
      >
        Add option
      </Button>
      <div className="space-y-2">
        <Label htmlFor="explanation">Explanation (optional), shown after answering</Label>
        <Textarea
          id="explanation"
          value={explanation}
          disabled={write.isPending}
          onChange={(event) => setExplanation(event.target.value)}
        />
      </div>
      {problem && <p role="alert" className="text-sm text-destructive">{problem}</p>}
      <ErrorNotice error={write.error} />
      <Button type="submit" disabled={write.isPending}>{write.isPending ? 'Saving…' : 'Save options'}</Button>
    </form>
  );
}

export default OptionsForm;
