# Building the backend

Each service has a `Dockerfile` in its own repository. Image names, registry and tags are not set in any `pom.xml`: the build command chooses them.

## Local stack

From the repository root:

```bash
docker compose up -d --build                        # everything except auth-service
docker compose up -d --build quiz-service           # one service and what it depends on
docker compose up -d postgres redis kafka-1 schema-registry   # infrastructure only
docker compose --profile auth up -d --build         # also auth-service, once cloned
docker compose --profile bank up -d --build         # also a local question bank on port 8088, empty until scripts/question-bank/copy-from-live.sh fills it
docker compose up -d pgadmin                        # also pgAdmin, connected to the local Postgres
```

| Service            | Host port |
|--------------------|-----------|
| api-gateway        | 8080      |
| engagement-service | 8082      |
| sse-service        | 8083      |
| profile-service    | 8084      |
| auth-service       | 8085      |
| quiz-service       | 8086      |
| question-bank      | 8088      |
| schema-registry    | 8090      |
| pgadmin            | 5050      |
| eureka-server      | 8761      |

A Postgres volume from before the bank was added needs its database once: `docker compose exec postgres createdb -U default question_bank`.

Containers always use the local Postgres, Redis, Kafka and Schema Registry. For Gemini calls, put a service account key at `infra/secure/vertex-ai-credentials.json` (ignored by git).

## One image

`edupulse-common` is not published, so services that use it (quiz, engagement, sse, profile) build it from `backend/common`, passed as a named build context:

```bash
cd backend/quiz-service
docker build --build-context common=../common -t quiz-service .
```

The other services need only `docker build .`.

## Maven

From the repository root, `make help` lists the build, test, image and deploy commands. They load `.env`.

`make build`, `make test` and `./mvnw` in a service directory still work. Run `mvn install` in `backend/common` first, and again when its schemas change.

Every service must declare `spring-boot-maven-plugin` in its `pom.xml`, with no configuration. The base starter parent only manages the plugin, and without the declaration the jar is not executable and the Docker build fails.

## Pushing to Artifact Registry

```bash
gcloud auth configure-docker us-central1-docker.pkg.dev
./scripts/docker/build-images.sh --push quiz-service   # from the repository root
```

`--help` lists the options. Images are tagged with the `pom.xml` version and `latest`.

## Planned: GitHub Actions

Postponed. A workflow will build and push the images in place of `scripts/docker/build-images.sh`. It must:

- check out `backend/common` beside the service and pass it as the `common` build context, or publish `edupulse-common` first
- push to `us-central1-docker.pkg.dev/<project>/edupulse/<service>`, the path Terraform deploys from (`infra/terraform/envs/dev/terraform.tfvars`)
- authenticate to Google Cloud with credentials that Terraform does not create yet
