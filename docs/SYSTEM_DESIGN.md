# SERO System Design Document

This document provides a comprehensive system design review of the **Smart Emergency Response Optimizer (SERO)**, analyzing components, data flows, algorithms, and architectural trade-offs.

---

## 1. Core Architectural Pillars

SERO is designed as a modular, three-tier Smart City Operating System:

```mermaid
graph TD
    Client[Next.js PWA Client]
    Gateway[FastAPI Application Gateway]
    Cache[(Redis Cache Store)]
    RelDB[(PostgreSQL Database)]
    DocDB[(MongoDB Audit Logs)]
    MLEngine[Python ML / Inference Engine]

    Client -->|WebSockets / HTTPS| Gateway
    Gateway -->|Rate Limiter & Sessions| Cache
    Gateway -->|Transactional Data| RelDB
    Gateway -->|Telemetry Logs| DocDB
    Gateway -->|Model Predictions| MLEngine
```

---

## 2. Storage Architecture

### Relational Database (PostgreSQL / SQLite Fallback)
- **Use Case**: Core relational entities including Tenants, Users, Cities, Incidents, Ambulances, Drones, Hospitals, and Assignments.
- **Multi-Tenancy Isolation**: Logical tenant isolation is enforced via a shared database schema. Every row in tenant-specific tables is filtered by `tenant_id`.
- **Indices**:
  - `tenants.slug` (Unique Index): Fast subdomain routing lookup.
  - `users.email` (Unique Index): Fast authentication queries.
  - `incidents.city_id` and `incidents.status` (Composite Index): Optimizes live dashboard maps rendering.
  - `ambulances.city_id` and `ambulances.status` (Composite Index): Optimizes available vehicle search loops.

### Document Database (MongoDB / Local JSON Fallback)
- **Use Case**: Event-driven audit logs, raw IoT sensor telemetries, and historical route traces.
- **Rationale**: Telemetry updates (oxygen pressure, speed, engine temp) occur every 3 seconds per vehicle. Writing these high-frequency, unstructured logs to relational tables would cause index fragmentation and lock contention. A document store scales writes horizontally and accommodates flexible sensor schemas.

---

## 3. Real-Time Pathfinding Trade-offs

The pathfinding system utilizes a `CityGridRouter` supporting A* and Dijkstra solvers:

$$\text{Complexity Analysis: } O((V + E) \log V)$$

### Dijkstra vs. A* Pathfinder
- **Dijkstra**: Evaluates paths outwards in all directions. Ideal when searching for multiple candidate endpoints (e.g., finding the nearest hospital from a list of hospitals).
- **A* Pathfinder**: Uses a Euclidean heuristic $h(n)$ estimating distance from candidate node to target. Greatly reduces search spaces (fewer node expansions) when pathing to a single destination (e.g., dispatching to a specific coordinate).
- **Blockage Handling**: Road closures map directly to grid nodes. The adjacency generator drops links to closed nodes, forcing the solver to route around blockages.

---

## 4. Concurrency & Event Handling

### FastAPI Async Loop
- Utilizes uvicorn's event loop to run the API gateway and digital twin simulation tick concurrently.
- A background `asyncio` loop triggers a simulation tick every 3 seconds:
  1. Computes battery/fuel consumption rates for active vehicles.
  2. Updates coordinates along route paths.
  3. Broadcasts updates via the WebSocket manager.

### WebSocket Connection Manager
- Clients open a single connection: `ws://host/api/ws/{tenant_id}`.
- Active websocket objects are stored in memory mapped under `tenant_id` hash sets. This restricts broadcasts to relevant subscribers and avoids cross-tenant leaks.
- Outbound updates are wrapped in `asyncio.gather` blocks to broadcast messages concurrently across connected clients.
