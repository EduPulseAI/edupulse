# CLAUDE.md

Guidance for coding assistants working on EduPulse.

## Read first

- `docs/quiz-and-auth-design.md` is the plan for the current work: quiz service on the question bank, Auth0 sign-in, phases, test matrix and open questions. Follow it, and update it in the same change when a decision changes.
- `README.md` and `docs/SYSTEM-DESIGN.md` describe the earlier design (Spring Boot 3.5, Gemini generation, instructor dashboard). Where they disagree with the design doc, the design doc wins.

## Layout

- `backend/*` are git submodules, each its own repository. Run `git submodule update --init`, commit inside the submodule first, then update the pointer here.
- `auth-service` is listed in `Makefile` but is not a submodule. Clone `EduPulseAI/auth-service` into `backend/auth-service` when you need it. It is removed in phase 4.
- `frontend` is the Nx workspace for the web app (`apps/web`) and its feature libraries (`features/*`). It replaces the separate `EduPulseAI/quizzer-frontend` repository. Scaffold with the next-feature generators.
- `docker-compose.yml` at the root builds and runs the local stack from each service's `Dockerfile`. See `backend/BUILD.md`.
- `infra/kafka` and `infra/postgres` hold config for the local containers. `infra/terraform` holds `envs` and `modules`.
- Shared Avro schemas live in `backend/common` (`src/main/avro`), published as `edupulse-common`.

## Contracts owned elsewhere

Read these in `EduPulseAI/question-bank`. Do not copy them here.

- `docs/schemas/rest-api-reference.md`: the endpoints the quiz service calls
- `docs/schemas/kafka-event-schema.md`: the `edu.question.*.v1` events it consumes

## Hard limits

- The question bank and IMS are live. Ask before merging, deploying, running migrations or changing configuration there.
- The quiz services and Gemini never receive client information.
- Question text lives only in the question bank. EduPulse stores question ID and version, option sets and results.
- The student always comes from the token, never from the request body. Never match accounts by email.
- The bank never trusts Auth0. The quiz service calls it with its own service token.
- AI question generation and tenancy are deferred. Do not build them.
- Every database change needs a Flyway migration. Avro changes are optional fields with defaults only.
- Keep new hosted services and migrations to a minimum.

## Stack

Java 21, Spring Boot 4 with the 2.0.x `spring-boot-base` and `spring-boot-jwt` starters, Spring HTTP interface clients (not Feign), and `next-feature` 0.2.4 or later for the frontend. Services not yet upgraded are on the released 1.0.5 parent. Upgrade quiz-service first, the others gradually. Keep a bare `spring-boot-maven-plugin` in every service `pom.xml` and no image settings.

## Commands

Run from a service directory. Integration tests use TestContainers, so Docker must be running. Where container ports are only reachable on localhost (rootless Docker), set `TESTCONTAINERS_HOST_OVERRIDE=localhost`.

```bash
./mvnw test
./mvnw spring-boot:run
```
