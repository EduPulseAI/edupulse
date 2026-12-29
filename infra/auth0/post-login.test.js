// Run: node --test infra/auth0/post-login.test.js
const { test } = require('node:test');
const assert = require('node:assert');
const { onExecutePostLogin } = require('./post-login.js');

const secrets = { EDUPULSE_CLIENT_ID: 'edupulse', EDUPULSE_AUDIENCE: 'api', GITHUB_ORG: 'org', GITHUB_TOKEN: 't' };

async function signIn({ client = 'edupulse', audience = 'api', userId = 'github|42', user = [200, { login: 'ada' }], membership }) {
  const result = { calls: [] };
  global.fetch = async (url) => {
    result.calls.push(url);
    const reply = url.endsWith('/user/42') ? user : membership;
    if (reply instanceof Error) throw reply;
    return { status: reply[0], ok: reply[0] < 300, json: async () => reply[1] };
  };
  await onExecutePostLogin(
    { secrets, client: { client_id: client }, resource_server: audience && { identifier: audience }, user: { user_id: userId } },
    { access: { deny: (m) => { result.denied = m; } },
      accessToken: { setCustomClaim: (k, v) => { result[k] = v; } } });
  return result;
}

test('active member is a candidate, checked by GitHub ID', async () => {
  const r = await signIn({ membership: [200, { state: 'active', role: 'member' }] });
  assert.deepEqual(r.edupulse_roles, ['CANDIDATE']);
  assert.equal(r.denied, undefined);
  assert.deepEqual(r.calls, ['https://api.github.com/user/42', 'https://api.github.com/orgs/org/memberships/ada']);
});

test('organization owner is an admin', async () => {
  const r = await signIn({ membership: [200, { state: 'active', role: 'admin' }] });
  assert.deepEqual(r.edupulse_roles, ['ADMIN', 'CANDIDATE']);
});

for (const [name, options] of Object.entries({
  'removed member or outsider': { membership: [404] },
  'invited but not joined': { membership: [200, { state: 'pending', role: 'member' }] },
  'deleted GitHub account': { user: [404] },
  'expired GitHub token': { user: [401] },
  'GitHub is down': { membership: new Error('timeout') },
  'not a GitHub login': { userId: 'auth0|42' },
  'EduPulse app without the API audience': { audience: null, membership: [404] },
  'another app asking for the EduPulse API': { client: 'kasm', membership: [404] },
})) {
  test(`refused: ${name}`, async () => {
    const r = await signIn(options);
    assert.ok(r.denied);
    assert.equal(r.edupulse_roles, undefined);
  });
}

test('other applications are left alone', async () => {
  const r = await signIn({ client: 'kasm', audience: null });
  assert.deepEqual(r, { calls: [] });
});
