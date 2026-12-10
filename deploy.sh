#!/usr/bin/env bash
set -euo pipefail

PROJECT_ID="${1:-property-staging-517105}"
REGION="${2:-asia-southeast1}"
SERVICE_NAME="propstage-ai"
IMAGE="asia-southeast1-docker.pkg.dev/${PROJECT_ID}/cloud-run-source-deploy/${SERVICE_NAME}:latest"

echo "1/2 Building container image via Cloud Build..."
gcloud builds submit . \
  --project "${PROJECT_ID}" \
  --tag "${IMAGE}" \
  --quiet

echo "2/2 Deploying ${SERVICE_NAME} to Google Cloud Run (${REGION})..."
gcloud run deploy "${SERVICE_NAME}" \
  --image "${IMAGE}" \
  --project "${PROJECT_ID}" \
  --region "${REGION}" \
  --allow-unauthenticated \
  --memory 1Gi \
  --cpu 1 \
  --port 8080 \
  --quiet
