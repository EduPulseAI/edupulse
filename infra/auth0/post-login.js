/**
 * Auth0 post-login action for EduPulse. Only active members of the GitHub organization may sign in,
 * and the access token carries their role in `edupulse_roles`. Any failure refuses the sign-in.
 *
 * Secrets: EDUPULSE_CLIENT_ID, EDUPULSE_AUDIENCE, GITHUB_ORG, and GITHUB_TOKEN with read access to
 * the organization's members. Sign-ins fail when GITHUB_TOKEN expires.
 */
exports.onExecutePostLogin = async (event, api) => {
  const { EDUPULSE_CLIENT_ID, EDUPULSE_AUDIENCE, GITHUB_ORG, GITHUB_TOKEN } = event.secrets;

  // The tenant has other applications (Kasm). Leave their sign-ins alone.
  const forEduPulse = event.client.client_id === EDUPULSE_CLIENT_ID
    || (event.resource_server && event.resource_server.identifier === EDUPULSE_AUDIENCE);
  if (!forEduPulse) return;

  const github = /^github\|(\d+)$/.exec(event.user.user_id);
  if (!github) return api.access.deny('Sign in with GitHub to use EduPulse.');

  const read = async (path) => {
    const response = await fetch(`https://api.github.com${path}`, {
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${GITHUB_TOKEN}`,
        'User-Agent': 'auth0-action',
      },
      signal: AbortSignal.timeout(5000),
    });
    if (response.status === 404) return null;
    if (!response.ok) throw new Error(`GitHub answered ${response.status}`);
    return response.json();
  };

  let membership;
  try {
    // By ID, because a username can be changed and then taken by someone else
    const user = await read(`/user/${github[1]}`);
    membership = user && await read(
      `/orgs/${encodeURIComponent(GITHUB_ORG)}/memberships/${encodeURIComponent(user.login)}`);
  } catch (error) {
    console.log(`Membership check failed: ${error.message}`);
    return api.access.deny('EduPulse could not check your GitHub membership. Try again later.');
  }

  if (!membership || membership.state !== 'active') {
    return api.access.deny('EduPulse is open to members of the GitHub organization only.');
  }
  api.accessToken.setCustomClaim('edupulse_roles',
    membership.role === 'admin' ? ['ADMIN', 'CANDIDATE'] : ['CANDIDATE']);
};
