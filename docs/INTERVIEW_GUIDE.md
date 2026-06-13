# SERO System Design Subsystem Interview Guide

This guide breaks down every subsystem of the **Smart Emergency Response Optimizer (SERO)**, explaining the design patterns, trade-offs, and scaling strategies for technical reviews.

---

## 1. Authentication & Security Subsystem

### Design Architecture
- **JWT Authentication**: Uses `PyJWT` to issue signed tokens containing user claims (`sub`, `role`, `tenant_id`, `session_token`).
- **MFA Flow**: Generates a 16-character base32 secret. Code verification calculates time-hashed TOTP indexes, allowing a +/- 1 step tolerance to handle clock drift.
- **Session Revocation**: User sessions are stored in database records. Active tokens must match a valid, non-blacklisted session, allowing remote session revocation.
- **Rate Limiting**: Implemented via a token-bucket algorithm using an in-memory or Redis-backed sliding window counter.

### Key Trade-offs
- **Stateful Sessions**: Storing sessions in the database adds a lookup read query to each API request. We mitigate this latency by caching active sessions in Redis with a 24-hour expiration.

---

## 2. Real-Time WebSockets Subsystem

### Design Architecture
- **WebSocket Manager**: A central manager stores active websocket connections in-memory inside dict mappings:
  ```python
  self.active_connections: Dict[int, Set[WebSocket]] = {}
  ```
  where the key is the `tenant_id`. This restricts real-time updates to clients within their organization.
- **Connection Lifecycle**: Maintains connections via basic ping-pong heartbeats to prune dead sockets.

### Key Trade-offs
- **In-Memory Sockets**: If the backend gateway scales horizontally to multiple nodes, a client on Node A won't receive messages broadcast from Node B.
- **Resolution**: In production, we configure Redis Pub/Sub as a message backplane, allowing socket events to replicate across all active gateway nodes.

---

## 3. Dispatch & Pathfinding Subsystem

### Design Architecture
- **Grid Mapping**: Projects coordinates onto a 15x15 grid centered on city landmarks.
- **$A^*$ Heuristic Pathfinder**: Optimizes routing calculations using estimated Euclidean distances to the target, reducing path search spaces compared to Dijkstra.
- **Road Closure Blocker**: Closure coordinates map to blocked grid nodes. The adjacency builder drops connections to these nodes, forcing routes to detour around blocks.

### Key Trade-offs
- **Grid Density**: A 15x15 grid is computationally efficient but lacks fine-grained street-level detail.
- **Resolution**: For high-fidelity deployments, the system can transition to OpenStreetMap (OSM) networks using libraries like `OSMnx` or interface with third-party routing engines (e.g., OSRM).

---

## 4. Unmanned Aerial Drone Subsystem

### Design Architecture
- **Dual Dispatch**: Triggers for critical emergencies (severity $\ge 8$).
- **Linear Pathing**: Drones bypass road systems and fly directly from the nearest idle base station.
- **Battery Constraints**: Drones must have a battery charge $>30\%$ to be eligible for dispatches.

### Key Trade-offs
- **Weather Sensitivity**: UAV flight capability degrades during rain or high winds.
- **Resolution**: The weather parameter from the city model is factored into drone dispatch decisions, falling back to ground ambulances if conditions are unsafe.

---

## 5. Machine Learning & Experimentation Lab

### Design Architecture
- **Estimator Suite**: Random Forest (hotspot risk), Gradient Boosting (demand volume), and Logistic Regression (hospital overload).
- **Auto-Sync Binary Loader**: If serialized `.joblib` binaries are missing from disk, the system triggers training scripts automatically to prevent inference downtime.
- **Federated Average simulator**: Computes global model updates by aggregating weights from isolated city nodes:
  $$W_{\text{global}} = \sum \frac{N_c}{N} W_c$$

### Key Trade-offs
- **Synthetic Data**: Initial models are trained on synthetic data distributions.
- **Resolution**: The ETL pipeline uploads real historical incidents to refine model performance.

---

## 6. Digital Twin Simulation Engine

### Design Architecture
- **Simulation Loop**: An asynchronous background loop ticks every 3 seconds, updating vehicle locations and telemetry (oxygen levels, fuel usage, speed).
- **Playback Ledger**: State history is logged to the database, allowing dispatchers to replay disaster scenarios.

---

## 7. Frontend Progressive Web App (PWA)

### Design Architecture
- **Service Worker (`sw.js`)**: Caches static shell assets and handles request interception.
- **Offline Queue**: Responder actions are queued locally in IndexedDB when offline, automatically syncing with the backend when the network is restored.
- **Dynamic CSS custom properties**: Inject custom brand colors (`primary_color`, `secondary_color`) into layouts dynamically.

---

## 8. Multi-Tenant Billing Subsystem

### Design Architecture
- **Subscription Tiers**: Restricts active vehicle allocations based on the tenant's subscription tier.
- **Stripe Webhook Integration**: Listens for Stripe events to adjust tenant subscription tiers and quotas.
