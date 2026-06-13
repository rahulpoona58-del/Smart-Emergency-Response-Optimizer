# SERO Deployment & Configuration Guide

This document describes how to configure, build, run, and deploy the **Smart Emergency Response Optimizer (SERO)** smart-city emergency operating system.

---

## Environment Variables Configuration

Create a `.env` file in the root directory. Below are the available parameters:

| Variable | Description | Default / Example |
|---|---|---|
| `DATABASE_URL` | PostgreSQL URL. Fallback: Local SQLite `sero.db` if unset. | `postgresql://user:pass@host:5432/db` |
| `MONGODB_URI` | MongoDB Connection URL. Fallback: Local JSON `logs_db.json`. | `mongodb://root:example@localhost:27017` |
| `MONGODB_DB_NAME` | MongoDB database name for audit logging. | `sero_logs` |
| `REDIS_URL` | Redis Cache Server URL. Fallback: In-memory store. | `redis://localhost:6379/0` |
| `SECRET_KEY` | JWT Secret Key for cryptography signature guards. | `sero-super-secret-key-change-in-production` |
| `ACCESS_TOKEN_EXPIRE_MINUTES`| JWT expiration lifecycle limit. | `1440` (24 hours) |
| `RATE_LIMIT_REQUESTS` | Maximum requests allowed per IP inside limit window. | `100` |
| `RATE_LIMIT_WINDOW_SECONDS` | Sliding window rate-limiting frame size. | `60` |

---

## Local Development Boot

### Prerequisites
- Python 3.10+ (tested up to 3.14)
- Node.js 18+ (LTS recommended)
- Optional: PostgreSQL, MongoDB, Redis

### 1. Run Backend Engine
```bash
cd backend
python -m venv .venv
# On Windows powershell:
.venv\Scripts\Activate.ps1
# On Linux/macOS:
source .venv/bin/activate

pip install -r requirements.txt
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```
The FastAPI documentation will be available at [http://127.0.0.1:8000/api/docs](http://127.0.0.1:8000/api/docs).

### 2. Run Frontend PWA Client
```bash
cd frontend
npm install
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) to view the client.

---

## Docker Compose Local Deployment

To run the complete production-mimicking environment locally using Docker, execute:

```bash
docker-compose up --build
```
This builds and starts:
- **Backend API Server**: Exposed on port `8000`
- **Frontend PWA Client**: Exposed on port `3000`
- **PostgreSQL**: Exposed on port `5432`
- **MongoDB**: Exposed on port `27017`
- **Redis**: Exposed on port `6379`

---

## Kubernetes Production Deployment

Kubernetes manifests are located under the `k8s/` folder. They include Persistent Volume Claims (PVCs), Deployments, Cluster IP Services, an Ingress Route, and an Horizontal Pod Autoscaler (HPA) to scale backend nodes dynamically.

### Apply Manifests
To orchestrate resources, run:
```bash
kubectl apply -f k8s/
```

### Inspect Pods & Routing
Verify that the services are active:
```bash
kubectl get pods -n default
kubectl get svc
kubectl get hpa
```
The Ingress controller routes traffic according to path matchers:
- `/api/` traffic is forwarded to the `backend-service` on port `8000`.
- All other traffic is routed to the `frontend-service` on port `3000`.
