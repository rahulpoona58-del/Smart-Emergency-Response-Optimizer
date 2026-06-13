# SERO API Specification Guide

This document catalogs the HTTP REST API endpoints and WebSocket channels of the **Smart Emergency Response Optimizer (SERO)**.

---

## Authentication Endpoints (`/api/auth`)

### 1. Register User
- **Endpoint**: `POST /api/auth/register`
- **Description**: Registers a new user session for a tenant organization.
- **Request Body**:
  ```json
  {
    "email": "user@domain.com",
    "password": "Password123!",
    "role": "dispatcher",
    "invitation_code": "invite_sero"
  }
  ```
- **Response** (`201 Created`):
  ```json
  {
    "id": 12,
    "email": "user@domain.com",
    "role": "dispatcher",
    "tenant_id": 1,
    "mfa_enabled": false
  }
  ```

### 2. Login (Get JWT Token)
- **Endpoint**: `POST /api/auth/login`
- **Description**: Authenticates email and password, returning a JWT token inside a security payload.
- **Request Body** (Form URL Encoded):
  - `username`: Email address string
  - `password`: Password string
- **Response** (`200 OK`):
  ```json
  {
    "access_token": "eyJhbGciOi...",
    "token_type": "bearer",
    "role": "dispatcher",
    "mfa_required": false
  }
  ```

### 3. Setup MFA
- **Endpoint**: `POST /api/auth/mfa/setup`
- **Headers**: `Authorization: Bearer <token>`
- **Description**: Generates a TOTP secret and returns a QR code payload.
- **Response** (`200 OK`):
  ```json
  {
    "secret": "JBSWY3DPEHPK3PXP",
    "qr_uri": "otpauth://totp/SERO:admin@sero.gov?secret=JBSWY3DPEHPK3PXP&issuer=SERO"
  }
  ```

### 4. Verify MFA
- **Endpoint**: `POST /api/auth/mfa/verify`
- **Headers**: `Authorization: Bearer <token>`
- **Request Body**:
  ```json
  {
    "code": "123456"
  }
  ```
- **Response** (`200 OK`):
  ```json
  {
    "success": true,
    "message": "MFA setup verified and activated."
  }
  ```

---

## Incident Endpoints (`/api/incidents`)

### 1. List Incidents
- **Endpoint**: `GET /api/incidents`
- **Headers**: `Authorization: Bearer <token>`
- **Query Parameters**:
  - `city_id` (optional, integer)
  - `status` (optional, string)
- **Response** (`200 OK`):
  ```json
  [
    {
      "id": 101,
      "category": "Cardiac Emergency",
      "severity": 9,
      "status": "responder_dispatched",
      "latitude": 40.7128,
      "longitude": -74.006,
      "address": "123 Broadway, NYC",
      "description": "Unconscious male, bystander CPR",
      "created_at": "2026-06-13T22:12:00Z"
    }
  ]
  ```

### 2. Create Incident
- **Endpoint**: `POST /api/incidents`
- **Headers**: `Authorization: Bearer <token>`
- **Request Body**:
  ```json
  {
    "category": "Road Accident",
    "severity": 7,
    "latitude": 40.715,
    "longitude": -74.010,
    "address": "456 Wall St, NYC",
    "description": "Multi-vehicle crash, minor injuries"
  }
  ```

---

## Dispatch Endpoints (`/api/dispatch`)

### 1. Get Dispatch Recommendation
- **Endpoint**: `GET /api/dispatch/recommend`
- **Headers**: `Authorization: Bearer <token>`
- **Query Parameters**:
  - `incident_id` (required, integer)
  - `algorithm` (optional, `A*` or `Dijkstra`, default `A*`)
- **Response** (`200 OK`):
  ```json
  {
    "incident_id": 101,
    "recommendation_found": true,
    "ambulance_id": 2,
    "plate_number": "NYC-A02",
    "vehicle_type": "ALS",
    "eta_minutes": 4.5,
    "confidence_score": 0.95,
    "explanation": "Ambulance NYC-A02 was selected as the optimal dispatch unit...",
    "path": [[40.717, -74.0], [40.712, -74.006]],
    "algorithm_used": "A*",
    "hybrid_drone_dispatched": true,
    "drone_id": 1,
    "drone_code": "DRN-NYC-01",
    "drone_eta_minutes": 2.1,
    "drone_path": [[40.713, -74.005], [40.712, -74.006]]
  }
  ```

### 2. Assign Dispatch Recommendation
- **Endpoint**: `POST /api/dispatch/assign`
- **Headers**: `Authorization: Bearer <token>`
- **Request Body**:
  ```json
  {
    "incident_id": 101,
    "ambulance_id": 2,
    "drone_id": 1,
    "path": [[40.717, -74.0], [40.712, -74.006]],
    "eta": 4.5,
    "explanation": "Nearest ALS crew recommended by A* solver."
  }
  ```

### 3. Verify Patient QR Handoff
- **Endpoint**: `POST /api/dispatch/verify-qr`
- **Headers**: `Authorization: Bearer <token>`
- **Request Body**:
  ```json
  {
    "assignment_id": 5,
    "scanned_hash": "incident_101_verified"
  }
  ```

---

## AI Prediction & ML Lab (`/api/predict`)

### 1. Predict Hotspots
- **Endpoint**: `GET /api/predict/hotspots`
- **Query Parameters**: `city_id` (required, integer)
- **Response** (`200 OK`):
  ```json
  {
    "city_id": 1,
    "hotspots": [
      {
        "zone_name": "North Sector",
        "latitude": 40.7248,
        "longitude": -74.026,
        "risk_index": 0.74,
        "severity_predicted": 5,
        "confidence_interval": [0.69, 0.79]
      }
    ],
    "algorithm": "Random Forest Classifier (v1.0.2)"
  }
  ```

### 2. Run RL Dispatch Agent Experiment
- **Endpoint**: `POST /api/predict/rl/train`
- **Headers**: `Authorization: Bearer <token>`
- **Request Body**:
  ```json
  {
    "algorithm": "dqn",
    "episodes": 200,
    "w_time": 0.4,
    "w_load": 0.3,
    "w_coverage": 0.3
  }
  ```

---

## WebSockets Channels (`/api/ws/{tenant_id}`)
Clients connect to `/api/ws/{tenant_id}` to subscribe to real-time events.

### Events Broadloaded:
- `live_incident_alert`: Fired when a new emergency is ingested.
- `telemetry_tick_updated`: Broadcasts sensor and vehicle coordinates recalculations every 3 seconds.
- `dispatch_assigned`: Emits route activation coordinates.
