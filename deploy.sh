#!/usr/bin/env bash

# ============================================================
#      SERO Smart City OS - Kubernetes Deployer
# ============================================================

set -euo pipefail

echo "============================================================"
echo "      Deploying SERO Smart City OS to Kubernetes Cluster"
echo "============================================================"

# 1. Check if kubectl is installed
if ! command -v kubectl &> /dev/null; then
    echo "ERROR: kubectl is not installed or not in PATH."
    exit 1
fi

# 2. Apply Kubernetes configs
echo "[1/3] Applying resources from k8s folder..."
kubectl apply -f k8s/

# 3. Check deployment status
echo "[2/3] Waiting for deployments rollout..."
kubectl rollout status deployment/backend-deployment
kubectl rollout status deployment/frontend-deployment

# 4. Get active services information
echo "[3/3] Fetching service endpoints..."
kubectl get svc
kubectl get ingress

echo "============================================================"
echo "      Deployment trigger completed successfully!"
echo "============================================================"
