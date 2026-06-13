# SERO Incident Dispatch Sequence Flow

This document details the sequence of transactions and events that occur when a citizen or system reports an incident, a dispatcher recommends a unit, a drone coordinates support, and patient transfer is verified at the hospital.

## Dispatch Sequence Diagram

The diagram below details the interactions between the PWA clients, backend gateway, optimization engine, database, and background daemons:

```mermaid
sequenceDiagram
    autonumber
    actor C as Citizen / Sensor
    actor D as Dispatcher Console
    participant G as FastAPI API Gateway
    participant S as Dispatch & Pathfinding Service
    participant W as WebSocket Broadcaster
    participant DB as SQL DB / NoSQL Audit Logs
    actor R as Field Responder
    actor H as Hospital Admin

    %% 1. Reporting
    C->>G: POST /api/incidents (incident category, severity, lat/lng)
    activate G
    G->>DB: Insert Incident (status="reported")
    G->>W: Publish incident_created event
    G-->>C: 201 Incident Created Response
    deactivate G

    W-->>D: WebSocket: live_incident_alert
    
    %% 2. Dispatch Recommendation
    D->>G: GET /api/dispatch/recommend?incident_id=X&algorithm=A*
    activate G
    G->>S: recommend_dispatch(incident_id, algorithm)
    activate S
    S->>DB: Query available ambulances in City
    S->>S: Run CityGridRouter.find_path() (avoids RoadClosure points)
    S->>S: Compute composite match score (Skill, Proximity, Adaptive Feedback)
    
    opt If severity >= 8 (Cardiac / Critical Accident)
        S->>DB: Query nearest idle Drone (battery > 30%)
        S->>S: Trigger dual air path calculation
    end
    
    S-->>G: Recommendation payload (Ambulance, Drone, ETA, Path coordinates)
    deactivate S
    G-->>D: Recommend Dispatch Response (with Explainable AI details)
    deactivate G

    %% 3. Allocation and Dispatch
    D->>G: POST /api/dispatch/assign (incident_id, ambulance_id, drone_id)
    activate G
    G->>S: create_assignment(incident_id, ambulance_id, drone_id)
    activate S
    S->>DB: Update Ambulance (status="in_transit")
    S->>DB: Update Drone (status="in_transit")
    S->>DB: Update Incident (status="responder_dispatched")
    S->>DB: Save Assignment (ETA, travel path)
    S->>DB: Log "incident_dispatched" audit to NoSQL Local JSON
    S-->>G: Assignment instance
    deactivate S
    G->>W: Publish dispatch_assigned event
    G-->>D: 200 Assignment Confirmed
    deactivate G

    W-->>R: WebSocket: vehicle_route_dispatch (triggers Route Navigation)

    %% 4. Handoff Verification
    R->>H: Presents QR code on device
    H->>G: POST /api/dispatch/verify-qr (assignment_id, scanned_hash)
    activate G
    G->>S: verify_qr_handoff(assignment_id, scanned_hash)
    activate S
    S->>S: Validate hash == "incident_X_verified"
    S->>DB: Update Incident (status="patient_transferred")
    S->>DB: Free Ambulance (status="available")
    S->>DB: Return Drone (status="returning")
    S->>DB: Increment Hospital ER load & deduct free ICU Bed
    S->>DB: Log "qr_patient_transferred" audit to NoSQL Local JSON
    S-->>G: Verification success response
    deactivate S
    G->>W: Publish handoff_verified event
    G-->>H: 200 Handoff Verified
    deactivate G
```

---

## Detailed Step Breakdown

### 1. Incident Reporting & Ingestion
- Incidents can be submitted via the `/api/incidents` endpoint.
- WebSockets immediately broadcast the incident to active dispatcher dashboards scoping matching `tenant_id` and `city_id` criteria.

### 2. Explainable AI Dispatch Recommendation
- The dispatch solver fetches available ambulances. It runs the pathfinder algorithm selected by the dispatcher (default `A*`) to traverse grid networks while avoiding `RoadClosure` coordinate boundaries.
- The composite match score is calculated as:
  $$\text{Match Score} = \frac{\text{Skill Score} \times \text{Adaptive Multiplier}}{\max(1.0, \text{Estimated Time})}$$
- Dual dispatches launch AED drones directly via linear air routes to maximize survival rates.

### 3. Patient Handoff QR Cryptography
- Once on scene and ready for transfer, the responder app displays a QR code containing `incident_<id>_verified`.
- The receiving hospital scans the QR code, triggering signature validation. This ensures authentic handoffs before updating hospital queue metrics and releasing vehicles back into service.
