# SERO Developer Onboarding Guide

Welcome to the **Smart Emergency Response Optimizer (SERO)** developer team! This guide will help you set up your local development environment and run your first code change.

---

## 1. Directory Structure Layout

The repository is structured into two main applications (Backend API and Frontend Next.js Client):

```
Smart Emergency Response Optimizer/
├── .github/workflows/    # CI/CD pipelines
├── backend/
│   ├── app/              # FastAPI core code
│   │   ├── ml/           # Machine learning models and scripts
│   │   ├── models/       # SQLAlchemy database schemas
│   │   ├── repositories/ # Repo patterns for DB actions
│   │   ├── routers/      # API endpoints definitions
│   │   ├── services/     # Business logic layers
│   │   └── utils/        # Pathfinding and rate limit helpers
│   ├── tests/            # Pytest test suite
│   ├── Dockerfile
│   └── requirements.txt
├── docs/                 # System documentation suite
├── frontend/
│   ├── app/              # Next.js pages and routes
│   ├── components/       # Leaflet maps and UI containers
│   ├── hooks/            # Websocket connection hooks
│   ├── Dockerfile
│   └── package.json
├── docker-compose.yml    # Multi-container local orchestration
└── k8s/                  # Kubernetes scaling manifests
```

---

## 2. Setting Up Your Workspace

### Backend Setup
1. Open your terminal in the `backend/` directory.
2. Initialize and activate a virtual environment:
   ```bash
   python -m venv .venv
   # Windows:
   .venv\Scripts\activate
   # Linux/macOS:
   source .venv/bin/activate
   ```
3. Install dependencies:
   ```bash
   pip install -r requirements.txt
   ```
4. Start the server:
   ```bash
   python -m uvicorn app.main:app --reload
   ```
   *Note: On first startup, the database is auto-seeded with cities (NYC, London, Paris) and standard credentials.*

### Frontend Setup
1. Open another terminal in the `frontend/` directory.
2. Install Node packages:
   ```bash
   npm install
   ```
3. Run the Next.js dev server:
   ```bash
   npm run dev
   ```
4. Access the web dashboard at [http://localhost:3000](http://localhost:3000).

---

## 3. Standard Login Credentials

The development database seeds the following roles with the default password `AdminPass123!`:

- **Superadmin User**: `admin@sero.gov`
- **Dispatcher User**: `dispatcher@sero.gov`
- **Hospital Manager**: `hospital@sero.gov`
- **Field Responder**: `responder@sero.gov`

---

## 4. Running the Tests

To run the backend test suite, run the following command from the `backend/` directory:

```bash
# Execute using local virtual environment python
python -m pytest -v
```

This verifies:
1. **Authentication**: Hashing algorithms, JWT generation, and TOTP bypass rules.
2. **Dispatch & Routing**: A* pathfinding, road closures blockages, and hybrid drone triggers.
3. **ML Pipeline**: Model serialization, inferences scoring, and logistic sigmoids.
