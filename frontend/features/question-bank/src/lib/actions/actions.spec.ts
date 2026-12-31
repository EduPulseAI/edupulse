/** @jest-environment node */
import { createServer, type IncomingMessage, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';

const mockAccessToken = jest.fn();
jest.mock('@feature/auth/server', () => ({ getAccessToken: () => mockAccessToken() }));

const id = '7b1f6a52-0d0c-4a57-9d6e-0a4b8c1d2e3f';
const at = { questionId: id, version: 2 };
const path = `/api/quiz/admin/questions/${id}/versions/2/options`;
const options = [{ text: ' Heap ', correct: true }, { text: 'Stack', correct: false }];

let server: Server;
let actions: typeof import('../../server');
let answer: { status: number; body?: unknown };
let calls: { method?: string; url?: string; authorization?: string; body: unknown }[];

/** Query parameters whichever way they are escaped */
const decode = (url = '') => {
  const { pathname, searchParams } = new URL(url, 'http://quiz');
  return [pathname, Object.fromEntries(searchParams)];
};

const read = async (request: IncomingMessage) => {
  let body = '';
  for await (const chunk of request) body += chunk;
  return body ? JSON.parse(body) : undefined;
};

beforeAll(async () => {
  server = createServer(async (request, response) => {
    const { method, url, headers } = request;
    calls.push({ method, url, authorization: headers.authorization, body: await read(request) });
    response.writeHead(answer.status, { 'Content-Type': 'application/json' });
    response.end(answer.body === undefined ? undefined : JSON.stringify(answer.body));
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  process.env.QUIZ_API_URL = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  actions = await import('../../server');
});

afterAll(() => new Promise((resolve) => server.close(resolve)));

beforeEach(() => {
  calls = [];
  mockAccessToken.mockResolvedValue('token');
});

it.each([
  ['searchQuestions', {}, 'GET', '/api/quiz/admin/questions', undefined],
  ['searchQuestions', { q: 'c++ & java', tags: ['java', 'c#'], page: 1 }, 'GET',
    '/api/quiz/admin/questions?q=c%2B%2B+%26+java&page=1&tags=java,c%23', undefined],
  ['getOptions', at, 'GET', path, undefined],
  ['writeOptions', { ...at, options, explanation: 'Because.' }, 'PUT', path,
    { options: [{ text: 'Heap', correct: true }, { text: 'Stack', correct: false }], explanation: 'Because.' }],
] as const)('%s(%j) calls %s %s with the token', async (name, request, method, url, body) => {
  answer = { status: 200, body: { ok: true } };

  const response = await actions[name](request as never);

  expect(response.success).toBe(true);
  expect(calls).toHaveLength(1);
  expect({ ...calls[0], url: decode(calls[0].url) }).toEqual({ method, url: decode(url), authorization: 'Bearer token', body });
});

it('names the setting when something else answers', async () => {
  answer = { status: 200 };

  const response = await actions.searchQuestions({});

  expect(response.success).toBe(false);
  expect(response.message).toContain('Check QUIZ_API_URL');
});

it('passes on what quiz-service says went wrong', async () => {
  answer = { status: 503, body: { type: 'about:blank', title: 'Unavailable', status: 503, detail: 'Try again later' } };

  expect(await actions.searchQuestions({})).toMatchObject({ success: false, error: { status: 503, detail: 'Try again later' } });
});

it.each([
  ['searchQuestions', { tags: Array(21).fill('a') }],
  ['getOptions', { questionId: '../../topics', version: 1 }],
  ['writeOptions', { ...at, options: options.slice(0, 1) }],
  ['writeOptions', { ...at, options: options.map((option) => ({ ...option, correct: true })) }],
  ['writeOptions', { ...at, options: [options[0], { text: 'Heap', correct: false }] }],
  ['writeOptions', { ...at, options: [options[0], { text: ' ', correct: false }] }],
] as const)('%s(%j) is refused without a call', async (name, request) => {
  expect((await actions[name](request as never)).success).toBe(false);
  expect(calls).toEqual([]);
});
