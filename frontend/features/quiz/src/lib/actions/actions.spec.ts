/** @jest-environment node */
import { createServer, type IncomingMessage, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';

const mockAccessToken = jest.fn();
jest.mock('@feature/auth/server', () => ({ getAccessToken: () => mockAccessToken() }));

const session = '7b1f6a52-0d0c-4a57-9d6e-0a4b8c1d2e3f';
const other = '1c9d3c1e-5f0b-4a37-8f43-6b6f1f0c9a11';

let server: Server;
let actions: typeof import('../../server');
let answer: { status: number; body?: unknown };
let calls: { method?: string; url?: string; authorization?: string; body: unknown }[];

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
  ['getTopics', { size: 50 }, 'GET', '/api/quiz/topics?size=50', undefined],
  ['startSession', { topicId: other }, 'POST', '/api/quiz/sessions/start', { topicId: other }],
  ['startSession', { mode: 'PREP' }, 'POST', '/api/quiz/sessions/start', { mode: 'PREP' }],
  ['completeSession', { sessionId: session }, 'POST', '/api/quiz/sessions/event',
    { sessionId: session, eventType: 'COMPLETED' }],
  ['getNextQuestion', { sessionId: session, adjustment: -1 }, 'GET',
    `/api/quiz/questions/next?sessionId=${session}&adjustment=-1`, undefined],
  ['submitAnswer', { sessionId: session, answerId: other }, 'POST', '/api/quiz/answer/submit',
    { sessionId: session, answerId: other }],
  ['rateQuestion', { sessionId: session, questionId: other, rating: 4 }, 'POST', '/api/quiz/prep/ratings',
    { sessionId: session, questionId: other, rating: 4 }],
] as const)('%s(%j) calls %s %s with the token', async (name, options, method, url, body) => {
  answer = { status: 200, body: { ok: true } };

  const response = await actions[name](options as never);

  expect(response.success).toBe(true);
  expect(calls).toEqual([{ method, url, authorization: 'Bearer token', body }]);
});

it('answers null when a prep session has no more questions', async () => {
  answer = { status: 204 };

  expect(await actions.getNextQuestion({ sessionId: session })).toMatchObject({ success: true, data: null });
});

it('names the setting when something else answers', async () => {
  answer = { status: 200 };

  const response = await actions.getTopics();

  expect(response.success).toBe(false);
  expect(response.message).toContain('Check QUIZ_API_URL');
});

it('passes on what quiz-service says went wrong', async () => {
  answer = { status: 403, body: { type: 'about:blank', title: 'Forbidden', status: 403, detail: 'Account not linked' } };

  expect(await actions.startSession({ mode: 'PREP' })).toMatchObject({
    success: false,
    error: { status: 403, detail: 'Account not linked' },
  });
});

it.each([
  ['startSession', {}],
  ['getNextQuestion', { sessionId: session, adjustment: 3 }],
  ['submitAnswer', { sessionId: session }],
  ['rateQuestion', { sessionId: session, questionId: other, rating: 0 }],
] as const)('%s(%j) is refused without a call', async (name, options) => {
  expect((await actions[name](options as never)).success).toBe(false);
  expect(calls).toEqual([]);
});
