import React, { StrictMode } from 'react';
import { QueryClientProvider, QueryClient } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import PrepSession from '../components/quiz/prep-session';
import QuizSession from '../components/quiz/quiz-session';
import TopicList from '../components/quiz/topic-list';

const mockActions = {
  getTopics: jest.fn(),
  startSession: jest.fn(),
  completeSession: jest.fn(),
  getNextQuestion: jest.fn(),
  submitAnswer: jest.fn(),
  rateQuestion: jest.fn(),
};
jest.mock('../../../features/quiz/src/lib/actions/topic.action', () => ({
  getTopicsAction: (options: unknown) => mockActions.getTopics(options),
}));
jest.mock('../../../features/quiz/src/lib/actions/session.action', () => ({
  startSessionAction: (options: unknown) => mockActions.startSession(options),
  completeSessionAction: (options: unknown) => mockActions.completeSession(options),
}));
jest.mock('../../../features/quiz/src/lib/actions/question.action', () => ({
  getNextQuestionAction: (options: unknown) => mockActions.getNextQuestion(options),
}));
jest.mock('../../../features/quiz/src/lib/actions/answer.action', () => ({
  submitAnswerAction: (options: unknown) => mockActions.submitAnswer(options),
}));
jest.mock('../../../features/quiz/src/lib/actions/rating.action', () => ({
  rateQuestionAction: (options: unknown) => mockActions.rateQuestion(options),
}));
jest.mock('next/navigation', () => ({ usePathname: () => '/quiz/prep' }));

const ok = (data?: unknown) => ({ success: true, data });
const failed = (status: number, detail: string) => ({
  success: false,
  data: {},
  error: { type: 'about:blank', title: 'Error', status, detail },
});
const question = (id: string, intensity: number | null = 3) => ({
  id,
  version: 1,
  text: `Question ${id}?`,
  tags: ['java'],
  intensity,
  choices: [
    { choiceId: `${id}-right`, value: `Right for ${id}` },
    { choiceId: `${id}-wrong`, value: `Wrong for ${id}` },
  ],
});
const started = (first = question('one')) => ok({ sessionId: 's', startedAt: 0, question: first });

/** With the app's own defaults, which send errors to the error page */
const show = (ui: React.ReactElement) =>
  render(
    <StrictMode>
      <QueryClientProvider
        client={new QueryClient({
          defaultOptions: { queries: { throwOnError: true, retry: false }, mutations: { throwOnError: true } },
        })}
      >
        {ui}
      </QueryClientProvider>
    </StrictMode>
  );
const click = async (name: string | RegExp) => {
  const button = screen.getByRole('button', { name });
  await waitFor(() => expect(button).toHaveProperty('disabled', false));
  fireEvent.click(button);
};

beforeAll(() => {
  global.ResizeObserver ??= class {
    observe() { /* not needed */ }
    unobserve() { /* not needed */ }
    disconnect() { /* not needed */ }
  };
});
beforeEach(() => Object.values(mockActions).forEach((action) => action.mockReset()));

describe('topic list', () => {
  it('links to each topic', async () => {
    mockActions.getTopics.mockResolvedValue(ok({ content: [{ id: 't1', skill: 'Java', tagLabels: ['java', 'jvm'] }] }));
    show(<TopicList />);

    expect((await screen.findByRole('link', { name: /Java/ })).getAttribute('href')).toBe('/quiz/t1');
  });

  it('says when there are none', async () => {
    mockActions.getTopics.mockResolvedValue(ok({ content: [] }));
    show(<TopicList />);

    expect(await screen.findByText('There are no topics yet.')).toBeTruthy();
  });
});

describe('quiz', () => {
  it('scores an answer, moves on and finishes', async () => {
    mockActions.startSession.mockResolvedValue(started());
    mockActions.submitAnswer.mockResolvedValue(
      ok({ isCorrect: false, correctAnswerId: 'one-right', explanation: 'Because.' })
    );
    mockActions.getNextQuestion.mockResolvedValue(ok(question('two', null)));
    mockActions.completeSession.mockResolvedValue(ok({ eventId: 'e' }));
    show(<QuizSession topicId="t1" />);

    expect(await screen.findByText('Question one?')).toBeTruthy();
    expect(mockActions.startSession).toHaveBeenCalledTimes(1); // React mounts twice in strict mode
    expect(mockActions.startSession).toHaveBeenCalledWith({ topicId: 't1' });
    expect(screen.getByRole('button', { name: 'Submit answer' })).toHaveProperty('disabled', true);

    fireEvent.click(screen.getByRole('radio', { name: /Wrong for one/ }));
    await click('Submit answer');
    expect(await screen.findByText('Not quite')).toBeTruthy();
    expect(screen.getByText('Because.')).toBeTruthy();
    expect(screen.getByRole('radio', { name: /Right for one.*Correct answer/ })).toBeTruthy();
    expect(screen.getByText('0 of 1 right')).toBeTruthy();
    expect(mockActions.submitAnswer).toHaveBeenCalledWith({ sessionId: 's', answerId: 'one-wrong' });

    await click('Next question');
    expect(await screen.findByText('Question two?')).toBeTruthy();
    expect(screen.getByText('Unranked')).toBeTruthy();
    expect(screen.queryByText('Not quite')).toBeNull();
    expect(screen.getByRole('button', { name: 'Submit answer' })).toHaveProperty('disabled', true);

    await click('Finish quiz');
    expect(await screen.findByText(/You got 0 of 1 right/)).toBeTruthy();
    expect(mockActions.completeSession).toHaveBeenCalledWith({ sessionId: 's' });
  });

  it('shows why it cannot start, and tries again', async () => {
    mockActions.startSession.mockResolvedValueOnce(failed(503, 'The question bank is down')).mockResolvedValue(started());
    show(<QuizSession topicId="t1" />);

    expect(await screen.findByText('The question bank is down')).toBeTruthy();
    await click('Try again');
    expect(await screen.findByText('Question one?')).toBeTruthy();
  });

  it('keeps the answer when submitting fails', async () => {
    mockActions.startSession.mockResolvedValue(started());
    mockActions.submitAnswer.mockResolvedValue(failed(500, 'It broke'));
    show(<QuizSession topicId="t1" />);

    fireEvent.click(await screen.findByRole('radio', { name: 'Right for one' }));
    await click('Submit answer');

    expect(await screen.findByText('It broke')).toBeTruthy();
    expect(screen.getByRole('radio', { name: 'Right for one' }).getAttribute('aria-checked')).toBe('true');
    expect(screen.getByRole('button', { name: 'Submit answer' })).toHaveProperty('disabled', false);
  });
});

describe('prep', () => {
  it('rates, skips, and completes the session after the last question', async () => {
    mockActions.startSession.mockResolvedValue(started());
    mockActions.rateQuestion.mockResolvedValue(ok());
    mockActions.completeSession.mockResolvedValue(ok({ eventId: 'e' }));
    mockActions.getNextQuestion
      .mockResolvedValueOnce(ok(question('two')))
      .mockResolvedValueOnce(ok(question('three')))
      .mockResolvedValueOnce(ok(null));
    show(<PrepSession />);
    expect(await screen.findByText('Question one?')).toBeTruthy();
    expect(mockActions.startSession).toHaveBeenCalledWith({ mode: 'PREP' });

    await click(/Mostly/);
    expect(await screen.findByText('Question two?')).toBeTruthy();
    expect(mockActions.rateQuestion).toHaveBeenCalledWith({ sessionId: 's', questionId: 'one', rating: 4 });

    await click('Skip for now');
    expect(await screen.findByText('Question three?')).toBeTruthy();
    expect(mockActions.rateQuestion).toHaveBeenCalledTimes(1);

    await click(/Confident/);
    expect(await screen.findByText('You have rated every question on your prep list.')).toBeTruthy();
    expect(mockActions.completeSession).toHaveBeenCalledWith({ sessionId: 's' });
  });

  it('does not rate twice when the next question fails to load', async () => {
    mockActions.startSession.mockResolvedValue(started());
    mockActions.rateQuestion.mockResolvedValue(ok());
    mockActions.getNextQuestion.mockResolvedValueOnce(failed(503, 'IMS is down')).mockResolvedValueOnce(ok(question('two')));
    show(<PrepSession />);
    await screen.findByText('Question one?');

    await click(/Partly/);
    expect(await screen.findByText('IMS is down')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Partly/ })).toHaveProperty('disabled', true);
    await click('Continue');

    expect(await screen.findByText('Question two?')).toBeTruthy();
    expect(mockActions.rateQuestion).toHaveBeenCalledTimes(1);
  });

  it('shows the account ID when the account is not linked', async () => {
    mockActions.startSession.mockResolvedValue(failed(403, 'Give your marketer this account ID: github|1'));
    show(<PrepSession />);

    expect(await screen.findByText('Give your marketer this account ID: github|1')).toBeTruthy();
  });

  it('offers to sign in again when the session has ended', async () => {
    mockActions.startSession.mockResolvedValue(failed(401, 'Unauthorized'));
    show(<PrepSession />);

    expect((await screen.findByRole('link', { name: 'Sign in' })).getAttribute('href')).toBe(
      '/auth?callbackUrl=%2Fquiz%2Fprep'
    );
  });
});
