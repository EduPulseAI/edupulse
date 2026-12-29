-- Writes the SQL that keeps existing sessions and progress when students move to token identities.
-- Quiz rows were saved under the auth-service user ID, so each user becomes a student with that ID.
-- Reads the auth-service database and changes nothing there. The output holds emails: pipe it, do not keep it.
--
-- 1. Straight after quiz-service first runs V2, before students return:
--      psql AUTH_DB -v step=users -f link-students.sql | psql QUIZ_DB -v ON_ERROR_STOP=1 -1
-- 2. At the Auth0 cutover, for users with a linked GitHub account:
--      psql AUTH_DB -v step=github -v auth0_issuer=https://TENANT.us.auth0.com/ -f link-students.sql | psql QUIZ_DB -v ON_ERROR_STOP=1 -1
--
-- A student who already signed in with the new identity keeps that row and is not linked.
\set QUIET on
\pset format unaligned
\pset tuples_only on
SELECT :'step' = 'users' AS users, :'step' = 'github' AS github \gset
\if :users
SELECT format('INSERT INTO students (id, created_at, updated_at, idp_issuer, idp_subject, email, name) '
              'VALUES (%L, now(), now(), %L, %L, %L, %L) ON CONFLICT DO NOTHING;',
              id, 'auth-service', email, email, name)
FROM users;
\elif :github
SELECT format('UPDATE students SET idp_issuer = %L, idp_subject = %L, updated_at = now() WHERE id = %L '
              'AND NOT EXISTS (SELECT 1 FROM students WHERE idp_issuer = %L AND idp_subject = %L);',
              :'auth0_issuer', 'github|' || "providerAccountId", "userId",
              :'auth0_issuer', 'github|' || "providerAccountId")
FROM accounts
WHERE provider = 'github';
\else
\warn 'Set step to users or github'
\endif
