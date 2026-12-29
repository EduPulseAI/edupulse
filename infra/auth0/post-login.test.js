// Run: node --test infra/auth0/post-login.test.js
const { test } = require('node:test');
const assert = require('node:assert');
const { onExecutePostLogin } = require('./post-login.js');

const secrets = {
  EDUPULSE_CLIENT_ID: 'edupulse', EDUPULSE_AUDIENCE: 'api', GITHUB_ORG: 'org', GITHUB_TOKEN: 't',
  AUTH0_DOMAIN: 'tenant', MANAGEMENT_CLIENT_ID: 'm', MANAGEMENT_CLIENT_SECRET: 's',
};
const active = (role) => [200, { state: 'active', role }];

async function signIn({ client = 'edupulse', audience = 'api', userId = 'github|42', authorization = { roles: [] },
  user = [200, { login: 'ada' }], membership = [404], token = [200, { access_token: 'mgmt' }], assign = [204] }) {
  const result = { calls: [], assigned: undefined, denied: undefined };
  global.fetch = async (url, options) => {
    result.calls.push(url);
    let reply;
    if (url.endsWith('/user/42')) reply = user;
    else if (url.includes('/memberships/')) reply = membership;
    else if (url.endsWith('/oauth/token')) reply = token;
    else if (url.includes('/api/v2/roles?')) {
      const name = decodeURIComponent(url.split('name_filter=')[1]);
      reply = [200, [{ id: 'other', name: `${name} Assistant` }, { id: `id of ${name}`, name }]];
    } else {
      assert.equal(url, 'https://tenant/api/v2/users/github%7C42/roles');
      assert.equal(options.headers.Authorization, 'Bearer mgmt');
      if (assign[0] === 204) result.assigned = JSON.parse(options.body).roles;
      reply = assign;
    }
    if (reply instanceof Error) throw reply;
    return { status: reply[0], ok: reply[0] < 300, json: async () => reply[1] };
  };
  await onExecutePostLogin(
    { secrets, authorization, client: { client_id: client }, resource_server: audience && { identifier: audience }, user: { user_id: userId } },
    { access: { deny: (message) => { result.denied = message; } } });
  return result;
}

for (const role of ['EduPulse Candidate', 'EduPulse Editor', 'EduPulse Anything New']) {
  test(`${role} signs in without GitHub being asked`, async () => {
    const r = await signIn({ userId: 'google-oauth2|7', authorization: { roles: ['Kasm User', role] } });
    assert.deepEqual(r, { calls: [], assigned: undefined, denied: undefined });
  });
}

test('a member without a role becomes a candidate', async () => {
  const r = await signIn({ membership: active('member') });
  assert.deepEqual(r.assigned, ['id of EduPulse Candidate']);
  assert.equal(r.denied, undefined);
});

test('an organization owner without a role becomes an admin', async () => {
  const r = await signIn({ membership: active('admin') });
  assert.deepEqual(r.assigned, ['id of EduPulse Admin']);
});

test('roles of other applications do not count', async () => {
  assert.ok((await signIn({ authorization: { roles: ['Kasm Admin'] } })).denied);
});

for (const [name, options] of Object.entries({
  'not in the organization': {},
  'invited but not joined': { membership: [200, { state: 'pending', role: 'member' }] },
  'deleted GitHub account': { user: [404] },
  'expired GitHub token': { user: [401] },
  'GitHub is down': { membership: new Error('timeout') },
  'no role and not a GitHub login': { userId: 'auth0|42' },
  'management secret is wrong': { membership: active('member'), token: [401] },
  'role cannot be assigned': { membership: active('member'), assign: [403] },
  'no authorization on the event': { authorization: undefined },
  'EduPulse app without the API audience': { audience: null },
  'another app asking for the EduPulse API': { client: 'kasm' },
})) {
  test(`refused: ${name}`, async () => {
    const r = await signIn(options);
    assert.ok(r.denied);
    assert.equal(r.assigned, undefined);
  });
}

test('other applications are left alone', async () => {
  const r = await signIn({ client: 'kasm', audience: null });
  assert.deepEqual(r, { calls: [], assigned: undefined, denied: undefined });
});
