/**
 * Auth0 post-login Action for EduPulse. Paste it into the Auth0 dashboard (Actions > Triggers > post-login);
 * nothing in this repository runs it. infra/auth0/README.md has the setup.
 *
 * Auth0 roles decide who may use EduPulse: anyone with a role whose name starts with "EduPulse " gets in, and
 * RBAC puts that role's permissions in the access token. GitHub only sets the first role: a user without one
 * becomes an admin if they own the organization, a candidate if they are a member, and is refused otherwise.
 */
const ROLE_PREFIX = 'EduPulse ';
const ADMIN = 'EduPulse Admin';
const CANDIDATE = 'EduPulse Candidate';

exports.onExecutePostLogin = async (event, api) => {
  const secrets = event.secrets;

  // The tenant has other applications (Kasm). Leave their sign-ins alone.
  const forEduPulse = event.client.client_id === secrets.EDUPULSE_CLIENT_ID
    || event.resource_server?.identifier === secrets.EDUPULSE_AUDIENCE;
  if (!forEduPulse) return;

  const roles = event.authorization?.roles ?? [];
  if (roles.some((role) => role.startsWith(ROLE_PREFIX))) return;

  try {
    const role = await startingRole(event.user.user_id, secrets);
    if (!role) return api.access.deny('You do not have access to EduPulse. Ask an administrator for a role.');
    await assignRole(event.user.user_id, role, secrets);
  } catch (error) {
    console.log(`Could not set the starting role: ${error.message}`);
    return api.access.deny('EduPulse could not check your access. Try again later.');
  }
};

async function startingRole(userId, { GITHUB_ORG, GITHUB_TOKEN }) {
  const github = /^github\|(\d+)$/.exec(userId);
  if (!github) return null;
  const read = (path) => request(`https://api.github.com${path}`, {
    headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${GITHUB_TOKEN}`, 'User-Agent': 'auth0-action' },
  });
  // By ID, because a username can be changed and then taken by someone else
  const user = await read(`/user/${github[1]}`);
  const membership = user
    && await read(`/orgs/${encodeURIComponent(GITHUB_ORG)}/memberships/${encodeURIComponent(user.login)}`);
  if (membership?.state !== 'active') return null;
  return membership.role === 'admin' ? ADMIN : CANDIDATE;
}

async function assignRole(userId, name, { AUTH0_DOMAIN, MANAGEMENT_CLIENT_ID, MANAGEMENT_CLIENT_SECRET }) {
  const json = { 'Content-Type': 'application/json' };
  const token = await request(`https://${AUTH0_DOMAIN}/oauth/token`, {
    method: 'POST',
    headers: json,
    body: JSON.stringify({
      grant_type: 'client_credentials',
      client_id: MANAGEMENT_CLIENT_ID,
      client_secret: MANAGEMENT_CLIENT_SECRET,
      audience: `https://${AUTH0_DOMAIN}/api/v2/`,
    }),
  });
  const headers = { ...json, Authorization: `Bearer ${token?.access_token}` };
  const found = await request(`https://${AUTH0_DOMAIN}/api/v2/roles?name_filter=${encodeURIComponent(name)}`, { headers });
  const role = found?.find((candidate) => candidate.name === name); // name_filter also matches part of a name
  if (!role) throw new Error(`No Auth0 role named ${name}`);
  const assigned = await request(`https://${AUTH0_DOMAIN}/api/v2/users/${encodeURIComponent(userId)}/roles`, {
    method: 'POST', headers, body: JSON.stringify({ roles: [role.id] }),
  });
  if (assigned === null) throw new Error('Auth0 did not find the user');
}

/** The JSON answer, or null for 404. */
async function request(url, options) {
  const response = await fetch(url, { ...options, signal: AbortSignal.timeout(5000) });
  if (response.status === 404) return null;
  if (!response.ok) {
    const { error_description: description, message } = await response.json().catch(() => ({}));
    throw new Error(`${new URL(url).host} answered ${response.status}: ${description ?? message ?? 'no reason given'}`);
  }
  return response.status === 204 ? {} : response.json();
}
