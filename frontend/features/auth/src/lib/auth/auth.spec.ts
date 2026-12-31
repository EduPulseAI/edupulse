/** @jest-environment node */
import type { Account } from 'next-auth';
import type { JWT } from 'next-auth/jwt';
import { logoutUrl } from './auth0';
import { jwt, session } from './callbacks';

jest.mock('../config/env', () => ({
  AUTH_AUTH0_ID: 'client',
  AUTH_AUTH0_SECRET: 'secret',
  AUTH_AUTH0_ISSUER: 'https://tenant.example',
}));

const accessToken = (permissions?: string[], id = '') =>
  `header.${Buffer.from(JSON.stringify({ permissions, id })).toString('base64url')}.signature`;

const answer = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });
const newTokens = (token: string, refresh_token?: string) =>
  answer(200, { access_token: token, refresh_token, expires_in: 3600 });

const signIn = (account: Partial<Account>) =>
  jwt({
    token: { sub: 'random-id', name: 'Sam' },
    account: { provider: 'auth0', type: 'oidc', providerAccountId: 'github|1', expires_in: 3600, ...account },
  } as Parameters<typeof jwt>[0]);

const read = (token: JWT) => jwt({ token } as Parameters<typeof jwt>[0]);

const expired = (refreshToken: string): JWT => ({
  sub: 'github|1',
  accessToken: accessToken(['quiz:take'], 'old'),
  refreshToken,
  accessTokenExpires: Date.now() - 1000,
  permissions: ['quiz:take'],
});

let fetchMock: jest.SpyInstance;

beforeEach(() => {
  fetchMock = jest.spyOn(global, 'fetch').mockRejectedValue(new Error('unexpected call'));
  jest.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('sign-in', () => {
  it('keeps the Auth0 subject and the permissions of the access token', async () => {
    const token = await signIn({ access_token: accessToken(['quiz:take']), refresh_token: 'r' });

    expect(token).toMatchObject({ sub: 'github|1', name: 'Sam', permissions: ['quiz:take'], refreshToken: 'r' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('gets a new token when the first one has no permissions yet', async () => {
    fetchMock.mockResolvedValueOnce(newTokens(accessToken(['quiz:take'])));

    const token = await signIn({ access_token: accessToken([]), refresh_token: 'first-sign-in' });

    expect(token).toMatchObject({ sub: 'github|1', permissions: ['quiz:take'], refreshToken: 'first-sign-in' });
  });

  it('still signs in when that new token is refused', async () => {
    fetchMock.mockResolvedValueOnce(answer(403, { error: 'invalid_grant' }));

    const token = await signIn({ access_token: accessToken([]), refresh_token: 'first-refused' });

    expect(token).toMatchObject({ permissions: [], refreshToken: 'first-refused' });
    expect(token?.error).toBeUndefined();
  });

  it('creates no session without an access token', async () => {
    expect(await signIn({})).toBeNull();
  });
});

describe('refresh', () => {
  it('leaves a valid token alone', async () => {
    const token = { ...expired('valid'), accessTokenExpires: Date.now() + 3_600_000 };

    expect(await read(token)).toBe(token);
  });

  it('replaces the tokens and permissions, once for concurrent requests', async () => {
    fetchMock.mockResolvedValueOnce(newTokens(accessToken(['options:read']), 'rotated'));

    const [one, two] = await Promise.all([read(expired('shared')), read(expired('shared'))]);

    expect(one).toMatchObject({ permissions: ['options:read'], refreshToken: 'rotated' });
    expect(two).toEqual(one);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toBe('https://tenant.example/oauth/token');
    expect(Object.fromEntries(init.body)).toEqual({
      grant_type: 'refresh_token', client_id: 'client', client_secret: 'secret', refresh_token: 'shared',
    });
  });

  it('asks again just before the new token expires, when refresh tokens do not rotate', async () => {
    jest.useFakeTimers();
    fetchMock.mockImplementation(async () => newTokens(accessToken(['quiz:take'])));
    const token = (await read(expired('reused'))) as JWT;

    jest.setSystemTime(Date.now() + 3_600_000 - 10_000);
    await read(token);

    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('ends the session when Auth0 refuses', async () => {
    fetchMock.mockResolvedValueOnce(answer(403, { error: 'invalid_grant' }));

    const token = (await read(expired('refused'))) as JWT;

    expect(token.error).toBe('RefreshTokenError');
    expect(token.accessToken).toBeUndefined();
    expect(token.refreshToken).toBeUndefined();
    expect(await read(token)).toBe(token); // no second call
  });

  it.each([
    ['cannot be reached', () => Promise.reject(new TypeError('fetch failed'))],
    ['has a problem', () => Promise.resolve(answer(503, {}))],
    ['is limiting requests', () => Promise.resolve(answer(429, {}))],
  ])('keeps the session when Auth0 %s, and tries again', async (name, failure) => {
    fetchMock.mockImplementationOnce(failure).mockResolvedValueOnce(newTokens(accessToken(['quiz:take'])));
    const token = expired(`retry ${name}`);

    expect(await read(token)).toBe(token);
    expect((await read(token))?.accessTokenExpires).toBeGreaterThan(Date.now());
  });
});

it('shows the browser the permissions, never the tokens', async () => {
  const shown = await session({
    session: { user: { name: 'Sam' }, expires: '' },
    token: expired('secret-refresh'),
  } as unknown as Parameters<typeof session>[0]);

  expect(shown).toEqual({ user: { id: 'github|1', name: 'Sam', permissions: ['quiz:take'] }, expires: '' });
});

it('builds the Auth0 logout address', () => {
  expect(logoutUrl('http://localhost:3000')).toBe(
    'https://tenant.example/v2/logout?client_id=client&returnTo=http%3A%2F%2Flocalhost%3A3000'
  );
});
