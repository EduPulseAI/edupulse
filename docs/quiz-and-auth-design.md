# EduPulse: quiz service and auth refactor design

Exported 2026-12-29 from the [living design doc](https://claude.ai/artifact/QrfSnMxkMsV7osLcCcsZDK). Once this file is committed, change the design here.

## Goals and scope

EduPulse becomes the candidate-facing app: candidates sign in through Auth0, practise questions from the shared question bank, and the quiz service serves and scores them. Onboarding-platform work drops below this in priority.

**In scope**

- Candidates sign in with GitHub through Auth0, the same identity they use for Kasm.
- The quiz service reads questions from the question bank and stops owning question text.
- auth-service is retired. Services validate Auth0 tokens directly.
- The adaptive loop keeps working: answers to Kafka, engagement scoring, difficulty adjustment.
- The frontend is rebuilt from scratch on the latest next-feature. quizzer-frontend is cluttered and is only a reference.
- profile-service is deferred. It stays on 1.0.5 and accepts only auth-service tokens, so profiles and resume upload do not work for candidates who sign in with Auth0 until it is upgraded.

**Out of scope for now**

- AI question generation. The bank has no generation, and the quiz service’s Gemini generation is paused until the bank flow works.
- Staff sign-in. Marketers, supporters and admins stay in IMS’s own auth.
- Tenancy and tag aliases, both deferred in the bank design.
- Changes to onboarding-platform beyond not blocking this work.

## Current state

The quiz service owns its own questions and the auth service owns its own accounts, so both need to change. This is read from the code in the EduPulse repositories, with quiz-service last changed on 2026-04-11 and auth-service on 2026-02-26.

| Component          | What it does today                                                                                                                                                                                                                                                       | Gap for this work                                                                                       |
|--------------------|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------------------------------------|
| quiz-service       | Postgres `quiz_service`, Redis, Kafka topics `quiz.answers` and `session.events`. Owns questions (text, 1 to 5 difficulty enum, answer choices, correct answer, explanation, topic, tag), topics, students, sessions and per-topic progress. Gemini generates questions. | Owns question content. Students are looked up by name. Difficulty is an enum, not the bank’s intensity. |
| auth-service       | Own HS-signed JWT. `POST /api/auth/login`, `/refresh`, `/signup`. Tables `users`, `accounts`, `sessions` and verification tokens, shaped like Auth.js’s adapter. Roles STUDENT, INSTRUCTOR, ADMIN.                                                                       | Duplicates what Auth0 does.                                                                             |
| api-gateway        | Routes `/api/auth`, `/api/profiles`, `/api/quiz`, `/api/students` and `/sse` through Eureka. The JWT block is commented out.                                                                                                                                             | Does not validate tokens.                                                                               |
| engagement-service | Reads `quiz.answers` and scores engagement.                                                                                                                                                                                                                              | Needs stable question and student IDs.                                                                  |
| quizzer-frontend   | Nx workspace. Auth.js with JWT sessions and a Prisma adapter dependency.                                                                                                                                                                                                 | Rebuild on next-feature 0.2.4 or later.                                                                 |
| quizzer-service    | The earlier question bank.                                                                                                                                                                                                                                               | Deprecated. Stop writes.                                                                                |

Four things in the code affect the plan:

- quiz-service used to set `jwt.security.public-paths: /**`. The 2.0.x upgrade removed it: only docs, health and error paths are public, and every other endpoint needs a token. The student now comes from the token, and candidates can open only their own sessions.
- With Actuator present, the jwt starter's own security chain backed off up to 2.0.1, so configured public paths and valid tokens got `401`. 2.0.2 fixes it ([issue 24](https://github.com/catuns-spring-boot/spring-boot-jwt/issues/24)), and quiz-service uses the starter's chain again. auth-service and profile-service are on 1.0.5, which has no fix, so they exclude Actuator's chain in their configuration. Remove that from profile-service when it moves to 2.0.x; Auth0 replaces auth-service.
- `submitAnswer` computes time spent as `Duration.between(now, session.updatedAt)`, which looks reversed and gives a negative value. Engagement scoring reads that field, so check it before relying on the scores.
- quiz-service is on `base-starter-parent` 2.0.0 and the 2.0.2-SNAPSHOT jwt starter, to be replaced by the 2.0.2 release before it is deployed. auth-service is on 1.0.5, because the 1.0.3 and 1.0.4 snapshots are no longer published. Trusting external issuers and the HTTP interface clients need the 2.0.x parent (Spring Boot 4.2, Java 21).

## Target architecture

The quiz service is the only EduPulse service that talks to the bank, and every candidate request carries an Auth0 token.

```mermaid
flowchart LR
    auth0["Auth0<br/>GitHub login"] <-->|OIDC sign-in| web["EduPulse web<br/>Next.js, Auth.js"]
    web -->|token| gw["API gateway<br/>passes the token"]
    gw --> quiz["Quiz service<br/>sessions, options"]
    quiz -->|reads| bank["Question bank<br/>questions, tags"]
    quiz -->|my prep| ims["IMS<br/>prep lists"]
    quiz -->|answers| kafka[["Kafka<br/>quiz.answers, edu.question.*.v1"]]
    kafka -->|bank events| quiz
    bank -->|publishes| kafka
    kafka -->|answers| eng["Engagement<br/>scores answers"]
```

The web app signs candidates in with Auth0 and the gateway passes their token to the quiz service. The quiz service reads questions from the bank with a token it signs itself and fetches prep lists from IMS. Quiz answers and bank events share one Kafka cluster on Aiven, once EduPulse has moved off Confluent.

## Auth refactor

Candidates sign in once with Auth0, every EduPulse service validates that token, and auth-service is retired. No new user service is built.

**Sign-in path**

1. The frontend uses Auth.js with the Auth0 provider and its own Auth0 application, separate from Kasm’s. GitHub is the only login option.
2. The Next.js server keeps the access token in the session and calls the gateway with it, so the token never reaches browser code.
3. The gateway forwards the `Authorization` header. Each service lists Auth0, with the EduPulse API audience, under `jwt.trust.issuers` in the 2.0.x jwt starter.
4. Auth0 puts the permissions of the user’s roles in the access token (RBAC), in the `permissions` claim. The starter’s `auth0` preset reads them, so no custom claim or mapper is needed.
5. The first request creates the student row, keyed by issuer and subject. The student always comes from the token, never from the request body, and candidates can open only their own sessions.

**What changes in the data**

| Item                                                 | Change                                                                                                                                                            |
|------------------------------------------------------|-------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| `students`                                           | Add `idp_issuer` and `idp_subject`, unique together. Keep the UUID `id` so Kafka events and progress rows stay valid. Email is stored but never used as a key.    |
| `users`, `accounts`, `sessions`, verification tokens | Stop writing. Export once for linking, then drop.                                                                                                                 |
| `/api/auth/*` and the gateway route                  | Remove after the frontend cuts over.                                                                                                                              |
| Roles                                                | Auth0 is the source of truth. Roles hold permissions there, and services check permissions, never role names. GitHub organization membership only sets the first role. |

**Service-to-service calls.** The quiz service calls the bank with a short-lived token it signs itself, using the 2.0.x starter’s service-token client. The bank adds the quiz service as a trusted issuer through its public key. The bank does not trust Auth0, so candidate tokens cannot read it.

**Access gate.** Anyone with a GitHub account can authenticate with Auth0, so the login action refuses users without an EduPulse role. On a first sign-in it gives organization owners the admin role and other active members the candidate role, saved in Auth0. After that only the Auth0 role counts, so someone outside the organization can be let in by giving them a role, and leaving the organization does not remove access: remove the role as well. The first sign-in needs GitHub and fails if its token expires; later ones do not. The setup is in `infra/auth0/README.md`. Keep the organization name in one setting that a tenant lookup can replace later.

**Phase 2 so far.** quiz-service accepts Auth0 tokens with its `auth0` profile and creates students from the token (`V2__student_identity.sql`); `/api/students` is gone from it. The login action is `infra/auth0/post-login.js`. The frontend’s auth feature signs in with Auth0, keeps the tokens in its encrypted session cookie, refreshes them, and shows the browser only the user’s ID and permissions. Other frontend features get the token on the server with `getAccessToken()`. Sign-in works against the real tenant. Still to do there: S2 and the linking cases. The topic list, quiz and prep screens are built (`/quiz`, `/quiz/{topicId}`, `/quiz/prep`), and so is the option editor for people with `options:write` (`/quiz/questions`). The quiz screen does not send an `adjustment` yet, because it does not read engagement events.

**Linking existing accounts.** The frontend sent the auth-service user ID as the student ID, so old sessions and progress are keyed by it. `scripts/auth/link-students.sql` turns each user into a student with that ID straight after quiz-service first runs V2, and moves the ones with a GitHub account to their Auth0 subject at cutover. auth-service only has password sign-in, so there may be few or no GitHub accounts, and everyone else starts fresh. If auth-service `accounts` rows have provider GitHub, `providerAccountId` is the GitHub numeric ID. Compare it with the ID in the Auth0 subject, which is `github|` plus that number, rather than matching on email or name. Accounts that do not match start fresh. profile-service needs the same change: it finds a profile by the username in the token, so it needs the issuer and subject columns and the 2.0.x parent before candidates switch to Auth0.

**IMS.** IMS accepts Auth0 candidate tokens on one new endpoint only, which returns the candidate’s question IDs and order with no client information. Accepting them everywhere is unsafe, because IMS’s process list is limited only for users with its own candidate role. IMS stores the Auth0 issuer and subject on the candidate record, and a marketer makes each link.

The endpoint is `GET /edupulse/prep`, in its own security chain: Auth0 is not in IMS’s list of trusted issuers, so the token fails everywhere else. It needs `quiz:take` and answers `{"questionIds": [...]}`: the prep of each of the candidate’s scheduled interviews, the soonest first, each question once. An IMS marketer or admin links the account with `PUT /candidates/{id}/edupulse-account`, from the account ID the candidate gives them. Until then `start` in prep mode answers `403` with that ID. IMS needs `EDUPULSE_AUTH0_ISSUER` and `EDUPULSE_AUTH0_AUDIENCE`, the same values as EduPulse’s; without them the endpoint is closed.

## Quiz service and the question bank

The quiz service keeps references to bank question versions, plus what the bank refuses to hold: answer options and each candidate’s results. It no longer stores question text.

| Quiz service today                                | After the change                                                                                               |
|---------------------------------------------------|----------------------------------------------------------------------------------------------------------------|
| `questions.question_text`                         | Read from the bank by question ID and version.                                                                 |
| `questions.difficulty_level` (1 to 5 enum)        | The bank’s intensity value on scale 1, which is also 1 to 5. A question without one counts as the middle of the scale. Sessions store `current_intensity` as an integer. |
| `questions.tag` and `topics.skill`                | Bank tags. A topic becomes a saved tag filter (labels plus any or all).                                        |
| `answer_choices`, `correct_answer`, `explanation` | A new append-only `mcq_option_set` table, pinned to a question ID and version.                                 |
| `sessions.current_question`                       | The question ID and version being asked.                                                                       |
| `student_progress`                                | Kept, keyed by student and topic.                                                                              |
| Gemini generation                                 | Paused. Option sets are written by hand until generation returns.                                              |

**Two practice modes**

- **Prep review.** Open questions from the candidate’s own prep list, which IMS provides. The candidate rates each one from 1 (could not answer) to 5 (confident). No options are needed. The list is read from IMS at each step with the candidate’s own token and is not stored. Skipped questions come back after the last one, retired ones are left out, and `next` answers `204` when every question is rated. Tokens from auth-service cannot use prep.
- **MCQ quiz.** Only questions whose current version has an option set for that same version. The bank’s MCQ approvals are not used: the pool can be thousands of questions, and an editor has already saved each option set. A new question version has no option set until someone adds one, so stale options are never shown against changed text.

**Choosing the next question**

1. Search the bank by the topic’s tags (`GET /api/v1/questions`, all or any mode), and keep the hits whose current version has an option set.
2. Read their intensity with `POST /api/v1/questions:batch-get` and `include=intensity`, up to 200 IDs a call.
3. Drop the last five asked, then choose at random among those nearest the target intensity. A question with no intensity, or one from an older scale, counts as the middle. `next` returns the missing intensity as null so the frontend can show "Unranked". A small pool repeats questions, but not twice in a row while it has another.
4. The target is the current question’s intensity plus the bandit’s adjustment, which the frontend passes to `next` as `adjustment` (-2 to 2), clamped to the bank’s current scale.
5. Read the chosen question from the bank once more. If it was retired or edited, rebuild the pool and choose again.

The candidate pool is cached in Redis with a one-hour TTL and cleared when an editor saves options. Step 5 means a retired or edited question is never served from it, so the bank’s events only matter for questions that gain or lose a tag or are new: they clear the cache at once, and without them that is noticed within the hour. The bank search has no intensity filter, which is why step 2 exists.

**Calling the bank.** The quiz service signs a five-minute token about itself (issuer `quiz-service`, audience `question-bank`) with its own RSA key, and the bank checks it with the public key at `/.well-known/jwks.json`. The bank gives it no roles, so it can only read. No student detail is sent. If the bank is down, `start` and `next` answer `503`, and answers can still be submitted.

**Phase 3 so far.** Built in quiz-service: option sets, the bank client, and the MCQ quiz on bank questions (`V3`, `V4`). Sessions from before are closed, because their questions are not in the bank. A completed session is final: `next` answers `409`, and starting the topic again opens a new one. Prep mode, its IMS endpoint and `question_response` are built too (`V5`; `V8` in IMS). The bank’s events clear the cached pools, in the `aiven` profile. Before deploying: set `JWT_PRIVATE_KEY` (a PKCS#8 PEM RSA key), `QUESTION_BANK_URL` and `IMS_URL` for quiz-service (prep answers `503` without the last), and `QUIZ_JWKS_URI` for the bank.

**Existing quiz-service questions.** Not imported. The bank-backed pool starts fresh, and the old tables are dropped in phase 4.

**Writing options.** Editors and admins write option sets on a screen in EduPulse, through `PUT /api/quiz/admin/questions/{id}/versions/{v}/options`. Each set records whether a person or a model wrote it (`source`). It needs the `options:write` permission. Editors find the question with a search that quiz-service passes to the bank under its own token, so the bank still does not trust Auth0 and candidates cannot browse it. Question text passes through and is not stored. Until someone is given the editor role in Auth0, only organization owners have it.

**Agents, later.** Under consideration, not designed: an MCP server on EduPulse so editors and candidates can use their own agent, for example to draft options for a question. EduPulse would then need no Gemini of its own. Keep every editor action a plain API call with its own role check, so an MCP server can be a thin layer over the same endpoints.

## Data model, APIs and events

The quiz database gains two tables and changes three; the API loses question and student management; the answer event gains optional fields. Each database change needs a Flyway migration. The quiz service has both Flyway and TestContainers. `V1__baseline.sql` holds the tables as they were; a database that already has them is marked as version 1 and keeps its data. Hibernate only validates the schema, in every profile, so changes start at `V2`.

**Database**

| Table | Change |
| --- | --- |
| `mcq_option_set` (new) | `id`, `question_id`, `question_version`, `options` (JSON list of option ID and text), `correct_option_id`, `explanation`, `source` (MANUAL or AI), `created_by`, `created_at`. Append-only. The newest row for a question and version is current. |
| `question_response` (new) | `id`, `student_id`, `session_id`, `question_id`, `question_version`, `kind` (MCQ or PREP), `chosen_option_id` and `correct`, or `rating` (1 to 5), `time_spent_ms`, `answered_at`. One row per answer or rating, never updated. Gives per-version history that otherwise only exists as Kafka events and counters. |
| `students` | Add `idp_issuer` and `idp_subject`, unique together. Email is optional and no longer unique. `pwd_hash` is unused and is dropped in phase 4. |
| `sessions` | `current_question_id` loses its foreign key and gains `current_question_version`. `current_option_set_id` pins the options the student saw, so an edit cannot change an open question. `topic_id` is new. `current_difficulty` becomes `current_intensity`. `mode` is MCQ or PREP; a prep session has no topic. |
| `topics` | Add `tag_labels` (JSON) and `tag_mode` (ANY or ALL). |
| `questions`, `answer_choices` | Dropped in phase 4. |

**Quiz API.** The `/api/quiz` paths stay where they are.

- `POST /api/quiz/sessions/start` takes a `topicId`, or `mode: PREP` without one.
- `GET /api/quiz/questions/next` returns question ID, version, text, tags and, in MCQ mode, the options without the correct flag.
- `POST /api/quiz/answer/submit` returns the correct option and explanation. Option IDs are unique to an option set, so it needs no question version.
- `POST /api/quiz/prep/ratings` records a self-rating (`sessionId`, `questionId`, `rating`) for the question the session is on. Ratings are not published as events.
- `PUT /api/quiz/admin/questions/{id}/versions/{v}/options` writes an option set, and `GET` reads the current one with the correct option. Needs `options:write` or `options:read`.
- `GET /api/quiz/admin/questions` searches the bank's active questions by text (`q`) and tags (`tags`, `tagMode`), a page at a time, and says which already have options for their current version (`hasOptions`). Needs `options:write`.
- Removed: question create and list, `POST /api/quiz/questions/generate`, and `/api/students`. The gateway drops its `/api/students` route.

**Events**

- `quiz.answers` and `session.events` keep their topics. `QuizAnswer` gains optional `questionVersion` and `intensity`, both defaulting to null, so engagement-service keeps working. The schema is in the EduPulseAI/common repository, at src/main/avro/quiz/quiz-answer.avsc, and services get it through the edupulse-common artifact. Add the fields there and publish that artifact before changing the quiz service.
- One Kafka cluster: EduPulse moves from Confluent Cloud to the Aiven cluster and Schema Registry that the bank and IMS share. quiz-service has a profile for each: `aiven` (TLS with a client certificate, basic auth for the registry) and `confluent` (API keys). The others get theirs with their 2.0.x upgrade.
- engagement-service reads what quiz-service writes, and sse-service what both write, so those three switch at the same time. Until then quiz-service is deployed as `prod,confluent`, without the bank’s events. profile-service only uses its own topic and can move alone.
- EduPulse has its own Aiven user. ACLs: admin, which includes creating them, on `quiz.answers`, `session.events`, `engagement.scores`, `adapt.actions` and `resume.uploads`, and read on `edu.question.*`. It must not reuse the certificate of IMS and the bank, because IMS publishes interview events on the same cluster. engagement-service will also need its internal `engagement-service-streams-*` topics.
- No topic name is used twice: IMS has `session.status.changed` (JSON), the bank `edu.question.*.v1`. A name must have one owner, because the registry keeps one schema per topic (`<topic>-value`): with a second, incompatible schema the producer’s sends fail, and JSON bypasses the registry and breaks the readers. New EduPulse topics start with `edupulse.`.
- quiz-service creates `quiz.answers` and `session.events` in its `aiven` profile. The tier allows replication factor 1 only, so engagement-service’s `replication-factor: 3` changes. Check the tier’s topic and partition limits first.
- The quiz service listens to the bank’s four `edu.question.*.v1` topics itself, with one `@KafkaListener` and no new service. Any event clears the cached pools; the values are never decoded, so it needs none of the bank’s schemas.

## Migration plan

The work runs in four phases, and each ends at a gate made of cases from the test matrix.

```mermaid
flowchart LR
    p1["1 Prepare<br/>Upgrade quiz-service to the 2.0.x parent<br/>Close open endpoints"]
    p2["2 Sign-in<br/>New Auth0 app with the org check<br/>Auth.js sign-in<br/>Old and new tokens"]
    p3["3 Bank-backed quiz<br/>Option sets<br/>MCQ and prep modes<br/>Intensity targeting<br/>Bank events clear cache"]
    p4["4 Cutover<br/>Answer event fields<br/>Switch the frontend<br/>Remove auth-service<br/>Drop old tables"]
    p1 -->|"Gate: tests pass, paths closed"| p2
    p2 -->|"Gate: S1 to S5, L1 to L3"| p3
    p3 -->|"Gate: M1 to M5, N1 to N5"| p4
    p4 -->|"Gate: E1 to E4, X2"| done(["Done"])
```

The frontend rebuild runs alongside phases 2 and 3. auth-service stays up until the phase 4 gate passes, so a failed sign-in rollout can fall back to it. Phase 1 comes first because the Auth0 issuer and the bank’s HTTP clients both need the 2.0.x parent.

## Test matrix

Every phase must pass the cases for the areas it touches, in the same style as the bank’s test plan. Integration tests use TestContainers.

| ID | Combination                                                          | Expected                                                                                      |
|----|----------------------------------------------------------------------|-----------------------------------------------------------------------------------------------|
| S1 | Active GitHub organization member signs in to EduPulse               | One student row is created, however many times they sign in.                                  |
| S2 | User whose EduPulse role and organization membership were removed     | Refused by the Auth0 login action at the next sign-in. No student row for a new user.         |
| S3 | Expired token, or a token from another issuer, sent to the quiz API  | `401`.                                                                                        |
| S4 | Token without `options:write` sent to write options or search        | `403`.                                                                                        |
| S5 | Candidate token sent straight to the bank                            | `401`. The bank does not trust Auth0 as an issuer.                                            |
| L1 | Old account with a GitHub ID that matches the Auth0 subject          | Linked, progress rows kept.                                                                   |
| L2 | Old account with no match                                            | New student, nothing merged.                                                                  |
| L3 | Two Auth0 users with the same email                                  | Never linked by email.                                                                        |
| N1 | Topic with two tags in ANY mode, then ALL mode                       | ALL returns a subset of ANY.                                                                  |
| N2 | Target intensity 4 and a +2 bandit adjustment                        | Clamped to the scale maximum.                                                                 |
| N3 | Pool contains questions with no intensity                            | Chosen as if at the scale midpoint, and returned with a null intensity.                       |
| N4 | Pool smaller than the five recent questions                          | Recent exclusion relaxes. Today the service throws `NotFound`.                                |
| N5 | Question retired while a session is open                             | Not served again, at once: the chosen question is checked with the bank.                      |
| M1 | An option set for the current version                                | Served in MCQ mode, whatever its approvals.                                                   |
| M3 | New question version, no option set yet                              | Not served in MCQ mode. Served in prep mode.                                                  |
| M4 | Second option set written for one version                            | The newest is used. The older row stays.                                                      |
| M5 | Any `next` response in MCQ mode                                      | Never contains the correct option.                                                            |
| P1 | Prep rating on a question                                            | Stored with question ID and version.                                                          |
| P2 | Prep question skipped, or retired in the bank                        | Skipped: comes back after the last one. Retired: left out.                                    |
| P3 | Prep list read from IMS                                              | IMS gets the candidate’s own token only, and returns question IDs only.                       |
| P4 | Account not linked, empty list, IMS down, or an auth-service token   | `403` with the account ID, `404`, `503`, `403`. No session is created.                        |
| P5 | Auth0 token on any other IMS endpoint, or an IMS token on this one   | `401`.                                                                                        |
| E1 | Answer submitted                                                     | The event carries the bank question ID and version, and engagement-service still consumes it. |
| E2 | Old consumer reads the new event                                     | Reads without error.                                                                          |
| E3 | Bank `version-created` event                                         | The cached pools are cleared.                                                                 |
| E4 | Time spent on an answer                                              | Never negative.                                                                               |
| X2 | After cutover                                                        | No route or code refers to auth-service.                                                      |

## Risks, decisions and open questions

The largest risks are locking candidates out during the auth cutover and exposing IMS events on the shared Kafka cluster. Two questions are still open.

**Decided**

- Auth0 is the identity provider for EduPulse and Kasm, with GitHub as the login. No new user service is built.
- EduPulse holds all candidate-facing features. IMS stays internal, and its merge to main is live.
- The frontend is rebuilt on next-feature 0.2.4 or later, based on quizzer-frontend.
- Service calls use Spring HTTP interface clients, not Feign.
- Each service builds from its own Dockerfile, and `docker-compose.yml` at the repository root runs the local stack. Image settings are gone from the service POMs. GitHub Actions will build and push images later; until then `scripts/docker/build-images.sh` does.
- quiz-service moves to the 2.0.x starters first. The other services follow gradually.
- quiz-service accepts tokens from auth-service, checked with the shared `JWT_SECRET`, and from Auth0 when its `auth0` profile is on. auth-service tokens stop at the phase 4 cutover.
- Auth0 owns roles and permissions: `quiz:take`, `options:read` and `options:write` so far. The login action looks members up by GitHub ID, not username.
- Question generation is off by default (`AI_CHAT_MODEL=none`) and answers `503`. Spring AI 2 replaced the Vertex AI Gemini starter with Google GenAI.
- Question generation is paused, and onboarding-platform drops below this work.
- EduPulse has no limited-access tier. People outside the GitHub organization need a role in Auth0. Tenant-based access may come later and is not designed here.

**Risks**

| Risk                                                            | Mitigation                                                                                                                  |
|-----------------------------------------------------------------|-----------------------------------------------------------------------------------------------------------------------------|
| Candidates locked out at cutover                                | Accept both auth-service and Auth0 tokens for one release using the starter’s multi-issuer trust, then remove auth-service. |
| Kafka cluster shared with IMS and the bank                      | A separate Aiven user for EduPulse, with ACLs for its own topics and reading the bank’s. Switch quiz, engagement and sse together. |
| Stale question pool                                             | Clear the Redis pool on bank events and keep the one-hour TTL as a backstop.                                                |
| Difficulty and intensity are different ideas                    | Map by value on scale 1 at first, and store intensity on events so engagement history can be read by scale version.         |
| Spring Boot 4.2 upgrade mixed with feature work                 | Upgrade quiz-service first as its own phase.                                                             |
| Open endpoints                                                  | Fix `public-paths: /**` before anything else is exposed through the gateway.                                                |

**Open questions**

- [x] Move EduPulse onto the bank’s Kafka cluster, or keep two clusters with a second consumer? Move to the bank’s Aiven cluster.
- [ ] Does EduPulse need an instructor role? `sessions.instructor_id` exists today.
- [x] Questions with no intensity: serve at the scale midpoint, or leave out of adaptive mode? Serve at the midpoint, shown as unranked.
- [x] Import the existing quiz-service questions, or start the bank-backed pool fresh? Start fresh.
- [x] Who writes option sets until generation returns: reviewers in IMS, or an admin screen in EduPulse? Editors, in EduPulse.
- [ ] Should bank search get an intensity filter, to drop the batch-get step?
- [x] Rebuild the frontend from scratch, or upgrade quizzer-frontend in place? Rebuild.
