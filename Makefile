# EduPulse Makefile. Run from the repository root.

SERVICES := eureka-server quiz-service engagement-service sse-service profile-service auth-service api-gateway

# Loads .env, if there is one, into the shell that runs a recipe. The shell reads it, not make's
# include, because include changes values that contain a dollar sign, a hash or quotes.
ENV := set -a; if [ -f .env ]; then . ./.env; fi; set +a;

# PROJECT_ID and REGION come from .env when set there
GCP_PROJECT := $${PROJECT_ID:-edupulse-483220}
GCP_REGION := $${REGION:-us-central1}

BUILD_IMAGES := ./scripts/docker/build-images.sh --project "$(GCP_PROJECT)" --registry "$(GCP_REGION)-docker.pkg.dev"
DEPLOY := ./scripts/gcloud/deploy-service.sh
DEPLOY_FLAGS := --project "$(GCP_PROJECT)" --region "$(GCP_REGION)"

.PHONY: help build test clean docker-build docker-push deploy \
	$(SERVICES:%=build-%) $(SERVICES:%=test-%) $(SERVICES:%=docker-build-%) \
	$(SERVICES:%=docker-push-%) $(SERVICES:%=deploy-%) \
	quiz engagement sse profile auth eureka apigw

help:
	@echo "EduPulse Build Commands (values in .env are loaded)"
	@echo "================================"
	@echo ""
	@echo "Maven Commands:"
	@echo "  make build                - Build all services (Maven)"
	@echo "  make test                 - Run tests for all services"
	@echo "  make clean                - Clean all services"
	@echo ""
	@echo "Docker Commands (service Dockerfiles):"
	@echo "  make docker-build         - Build Docker images locally"
	@echo "  make docker-push          - Build and push images to Artifact Registry"
	@echo ""
	@echo "Individual Service Commands:"
	@echo "  make build-SERVICE        - Build one service (e.g., make build-quiz-service)"
	@echo "  make test-SERVICE         - Test one service"
	@echo "  make docker-build-SERVICE - Build one Docker image"
	@echo "  make docker-push-SERVICE  - Build and push one Docker image"
	@echo "  make deploy-SERVICE       - Redeploy one Cloud Run service"
	@echo ""
	@echo "Available services: $(SERVICES)"

# All services
build:
	@$(ENV) for service in $(SERVICES); do \
		echo "Building $$service..."; \
		(cd backend/$$service && ./mvnw clean install -DskipTests) || exit 1; \
	done

test:
	@$(ENV) for service in $(SERVICES); do \
		echo "Testing $$service..."; \
		(cd backend/$$service && ./mvnw test) || exit 1; \
	done

clean:
	@for service in $(SERVICES); do \
		echo "Cleaning $$service..."; \
		(cd backend/$$service && ./mvnw clean) || exit 1; \
	done

docker-build:
	@echo "Building Docker images..."
	@$(ENV) $(BUILD_IMAGES)

docker-push:
	@echo "Building and pushing Docker images..."
	@$(ENV) $(BUILD_IMAGES) --push

deploy:
	@echo "Deploying services..."
	@$(ENV) $(DEPLOY)

# One service
$(SERVICES:%=build-%): build-%:
	@$(ENV) cd backend/$* && ./mvnw clean install

$(SERVICES:%=test-%): test-%:
	@$(ENV) cd backend/$* && ./mvnw test

$(SERVICES:%=docker-build-%): docker-build-%:
	@$(ENV) $(BUILD_IMAGES) $*

$(SERVICES:%=docker-push-%): docker-push-%:
	@$(ENV) $(BUILD_IMAGES) --push $*

$(SERVICES:%=deploy-%): deploy-%:
	@$(ENV) $(DEPLOY) $* $(DEPLOY_FLAGS)

# Quick shortcuts
quiz: docker-push-quiz-service
engagement: docker-push-engagement-service
sse: docker-push-sse-service
profile: docker-push-profile-service
auth: docker-push-auth-service
eureka: docker-push-eureka-server
apigw: docker-push-api-gateway
