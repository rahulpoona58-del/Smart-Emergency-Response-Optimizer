# SERO System Design Review (Interview Prep)

This document compiles talking points, core architectural decisions, and trade-offs of the **Smart Emergency Response Optimizer (SERO)**, structured for technical interviews and system design reviews.

---

## 1. Multi-Tenancy Architecture
- **Approach**: Database-level logical isolation (shared database, tenant-specific columns).
- **Rationale**: Keeps database administration overhead low while supporting dynamic SaaS scaling. The application layer filters all queries by `tenant_id` fetched from the validated JWT token claims, ensuring strong access isolation.
- **Trade-Off**: Less physical isolation than database-per-tenant architectures, but significantly more cost-efficient and easier to upgrade or patch schemas.

---

## 2. Explainable AI (XAI) in Dispatch
- **Feature**: Every recommendation returned by `/api/dispatch/recommend` contains an `explanation` field.
- **Why it matters**: In high-stress medical environments, dispatchers must trust the dispatch recommendations. Providing a rationale (e.g. *"selected AMB-ALS-99 due to proximity and ALS crew skill levels matching the incident severity"*) reduces dispatcher cognitive load.
- **Implementation**: The dispatch recommendation combines quantitative heuristics (estimated travel time from pathfinding) and categorical rules (required crew skill levels based on incident severity).

---

## 3. Hybrid Drone-Ambulance Coordination
- **Mechanism**: Dual dispatches for critical incidents (severity $\ge$ 8).
- **Execution**: While the ambulance navigates road grids (calculated via A* or Dijkstra), a payload drone launches from its base directly via a linear coordinate route. Drones arrive ahead of vehicles to deliver immediate first-aid items (e.g., AEDs).
- **Fail-safe**: Drones require a battery charge $>30\%$ to be eligible for selection. If no drone is available, the system falls back to standard ambulance dispatches automatically without blocking.

---

## 4. Zero-Config Fallback Design
- **Problem**: Deploying services locally with dependencies (Postgres, MongoDB, Redis) can lead to configuration friction.
- **Solution**: The application layer automatically implements fallbacks:
  - If no database URL is set, SQLAlchemy routes to an SQLite database file (`sero.db`).
  - If no MongoDB URI is set, a JSON file-based repository handles unstructured logging (`logs_db.json`).
  - If no Redis URL is set, thread-safe memory dictionaries rate-limit requests and cache user credentials.

---

## 5. Concurrency & High Performance
- **Rate Limiting**: Enforced via a sliding Token-Bucket algorithm to prevent DDoS and brute-force attacks on sensitive endpoints.
- **Websocket Broadcasts**: Client updates are isolated by tenant channels. The connections manager prevents global leaks by mapping active websockets into specific tenant sets.
- **Background Telemetry tick**: Telemetry simulations run asynchronously, broadcasting ticks every 3 seconds to keep client maps synchronized.
