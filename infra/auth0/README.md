# Auth0 setup for EduPulse

Auth0 decides who can do what. Services check permissions, never role names, so roles can change here without a code change.

1. **API.** Create one for EduPulse. Its identifier, such as `https://api.edupulse`, is `AUTH0_AUDIENCE`; it cannot be changed later and need not be a real address. Turn on **Allow Offline Access**, so the frontend can refresh tokens. Under RBAC Settings, turn on **Enable RBAC** and **Add Permissions in the Access Token**.
2. **Permissions** on that API, and **roles** that hold them. Every EduPulse role name starts with `EduPulse `, because Kasm shares the tenant:

   | Role               | Permissions                                  |
   |--------------------|----------------------------------------------|
   | EduPulse Candidate | `quiz:take`                                  |
   | EduPulse Editor    | `quiz:take`, `options:read`, `options:write` |
   | EduPulse Admin     | `quiz:take`, `options:read`, `options:write` |

3. **Application** for the frontend, of type Regular Web Application. Turn on only the GitHub connection for it. For local development:
   - Allowed Callback URL: `http://localhost:3000/api/auth/callback/auth0` (the Auth.js default)
   - Allowed Logout URL: `http://localhost:3000`

   Kasm may already have a GitHub connection in the tenant, which EduPulse can share. It needs its own GitHub OAuth app keys, not Auth0's development keys.
   Then let it use the API: **Applications > APIs >** the EduPulse API **> Application Access**, edit this application, choose **Grant Access** under **User-Delegated Access** with **Always grant all permissions**, and save. Without this every sign-in fails with `Client "..." is not authorized to access resource server`, unless the API's **User-Delegated Access** policy is **All apps allowed**. The user's roles still decide which permissions they get.
4. **Machine-to-machine application** for the login action, authorized for the Auth0 Management API with `read:roles`, `update:users` and `create:role_members`.
5. **Login action.** Paste `post-login.js` into a new post-login Action, add its secrets, deploy it and add it to the post-login trigger:

   | Secret                                             | Value                                                                                         |
   |----------------------------------------------------|-----------------------------------------------------------------------------------------------|
   | `EDUPULSE_CLIENT_ID`                               | The frontend application's client ID                                                          |
   | `EDUPULSE_AUDIENCE`                                | The API identifier                                                                            |
   | `GITHUB_ORG`, `GITHUB_TOKEN`                       | The organization, and a token that can read its members. First sign-ins fail when it expires. |
   | `AUTH0_DOMAIN`                                     | The tenant's own domain, not a custom one                                                     |
   | `MANAGEMENT_CLIENT_ID`, `MANAGEMENT_CLIENT_SECRET` | From step 4                                                                                   |

GitHub sets only the first role. To remove someone's access, remove their role **and** their organization membership: a member without a role gets the starting role again at the next sign-in. Someone outside the organization can sign in once they have a role.

**To check on the real tenant:** Auth0 does not document whether a role assigned during a sign-in reaches that sign-in's token. If it does not, the frontend gets a second token straight away, when the first has no permissions.

quiz-service needs `AUTH0_ISSUER` (`https://TENANT.us.auth0.com/`, ending with a slash) and `AUTH0_AUDIENCE`, with the `auth0` profile on. Compose turns the profile on when `.env` sets the issuer.
