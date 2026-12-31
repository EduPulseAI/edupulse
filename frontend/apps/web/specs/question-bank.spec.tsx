import React, { StrictMode } from 'react';
import { QueryClientProvider, QueryClient } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import OptionEditor from '../components/question-bank/option-editor';

const mockActions = { search: jest.fn(), get: jest.fn(), write: jest.fn() };
jest.mock('../../../features/question-bank/src/lib/actions/question.action', () => ({
  searchQuestionsAction: (options: unknown) => mockActions.search(options),
}));
jest.mock('../../../features/question-bank/src/lib/actions/options.action', () => ({
  getOptionsAction: (options: unknown) => mockActions.get(options),
  writeOptionsAction: (options: unknown) => mockActions.write(options),
}));
jest.mock('next/navigation', () => ({ usePathname: () => '/quiz/questions' }));

const id = '7b1f6a52-0d0c-4a57-9d6e-0a4b8c1d2e3f';
const ok = (data?: unknown) => ({ success: true, data });
const failed = (status: number, detail: string) => ({
  success: false,
  data: {},
  error: { type: 'about:blank', title: 'Error', status, detail },
});
const found = (hasOptions: boolean, total = 1, page = 0) =>
  ok({ items: [{ id, version: 2, text: 'What is the heap?', tags: ['java'], hasOptions }], page, size: 20, total });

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

const type = (name: string, value: string) => fireEvent.change(screen.getByLabelText(name), { target: { value } });

beforeAll(() => {
  global.ResizeObserver ??= class {
    observe() { /* not needed */ }
    unobserve() { /* not needed */ }
    disconnect() { /* not needed */ }
  };
});
beforeEach(() => Object.values(mockActions).forEach((action) => action.mockReset()));

it('searches by text and tags, and pages through the results', async () => {
  mockActions.search.mockImplementation(async ({ page }) => found(false, 45, page));
  show(<OptionEditor />);
  expect(await screen.findByText('45 questions')).toBeTruthy();

  type('Text', ' heap ');
  type('Tags, separated by commas', 'java, , jvm ');
  await click('Search');
  await waitFor(() => expect(mockActions.search).toHaveBeenLastCalledWith({ q: 'heap', tags: ['java', 'jvm'], page: 0 }));

  await click('Next');
  expect(await screen.findByText('Page 2 of 3')).toBeTruthy();
  expect(mockActions.search).toHaveBeenLastCalledWith({ q: 'heap', tags: ['java', 'jvm'], page: 1 });

  await click('Write options');
  await click('Back to questions');
  expect(await screen.findByText('Page 2 of 3')).toBeTruthy();
  expect(screen.getByLabelText('Text')).toHaveProperty('value', 'heap');
});

it('writes options for a question without any', async () => {
  mockActions.search.mockResolvedValueOnce(found(false)).mockResolvedValue(found(true));
  mockActions.write.mockResolvedValue(ok({}));
  show(<OptionEditor />);
  await screen.findByText('Needs options');
  await click('Write options');

  type('Option 1', 'Shared memory');
  type('Option 2', 'Shared memory');
  await click('Save options');
  expect((await screen.findByRole('alert')).textContent).toBe('Fill in every option');
  await click('Remove option 4');
  await click('Remove option 3');
  await click('Save options');
  expect(await screen.findByText('Mark one option as correct')).toBeTruthy();
  fireEvent.click(screen.getByRole('radio', { name: 'Option 1 is correct' }));
  await click('Save options');
  expect(await screen.findByText('Options must differ')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Remove option 1' })).toHaveProperty('disabled', true);
  expect(mockActions.write).not.toHaveBeenCalled();

  type('Option 2', 'A queue');
  await click('Save options');
  expect(await screen.findByText('Options saved.')).toBeTruthy();
  expect(await screen.findByText('Has options')).toBeTruthy();
  expect(mockActions.get).not.toHaveBeenCalled();
  expect(mockActions.write).toHaveBeenCalledWith({
    questionId: id,
    version: 2,
    options: [{ text: 'Shared memory', correct: true }, { text: 'A queue', correct: false }],
    explanation: undefined,
  });
});

it('edits the current options, and keeps the changes when saving fails', async () => {
  mockActions.search.mockResolvedValue(found(true));
  mockActions.get.mockResolvedValue(
    ok({ options: [{ id: 'a', text: 'Heap' }, { id: 'b', text: 'Stack' }], correctOptionId: 'b', explanation: 'Because.' })
  );
  mockActions.write.mockResolvedValue(failed(503, 'Try again later'));
  show(<OptionEditor />);
  await screen.findByText('Has options');
  await click('Edit options');

  expect(await screen.findByDisplayValue('Stack')).toBeTruthy();
  expect(screen.getByRole('radio', { name: 'Option 2 is correct' }).getAttribute('aria-checked')).toBe('true');
  type('Option 1', 'Registers');
  await click('Save options');

  expect(await screen.findByText('Try again later')).toBeTruthy();
  expect(screen.getByLabelText('Option 1')).toHaveProperty('value', 'Registers');
  expect(mockActions.write.mock.calls[0][0]).toMatchObject({ explanation: 'Because.' });
});

it('says when the search fails', async () => {
  mockActions.search.mockResolvedValueOnce(failed(503, 'The question bank is down')).mockResolvedValue(found(false));
  show(<OptionEditor />);

  expect(await screen.findByText('The question bank is down')).toBeTruthy();
  await click('Try again');
  expect(await screen.findByText('What is the heap?')).toBeTruthy();
});
