#!/usr/bin/env bash
set -euo pipefail

PROJECT_ID="${1:-justbuildlah26sin-6557}"
REGION="${2:-asia-southeast1}"
SERVICE_NAME="propstage-ai"

echo "Deploying ${SERVICE_NAME} to Google Cloud Run..."
echo "  Project: ${PROJECT_ID}"
echo "  Region:  ${REGION}"

gcloud run deploy "${SERVICE_NAME}" \
  --source . \
  --project "${PROJECT_ID}" \
  --region "${REGION}" \
  --allow-unauthenticated \
  --memory 1Gi \
  --cpu 1 \
  --port 8080
