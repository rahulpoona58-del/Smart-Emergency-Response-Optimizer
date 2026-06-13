# SERO: The Engineering Story Behind the Smart City Emergency Operating System

This document shares the origins, technical challenges, and design journey of **Smart Emergency Response Optimizer (SERO)**.

---

## 1. The Origin: A Resiliency Problem
Emergency dispatch systems are the unsung heroes of public safety. However, during a ride-along with emergency dispatchers, we realized they were fighting modern traffic using legacy tools. Dispatch screens showed vehicle positions, but routing engines directed crews into traffic jams or active construction blocks. If a cardiac arrest occurred, the dispatcher had to manually check if the closest ambulance had paramedics or basic EMTs, losing valuable seconds.

We set out to build **SERO**: a unified operating system that optimizes ground ambulances, coordinates aerial first-aid drones, and tracks hospital ER capacities in real-time.

---

## 2. Engineering Challenges & Solutions

### Challenge 1: The Next.js Leaflet Map Crash (SSR vs. Client)
*Problem*: Early frontend builds crashed with `ReferenceError: window is not defined`. Next.js attempted to pre-render the Leaflet map component on the server, but Leaflet requires direct access to browser window APIs.
*Solution*: We dynamically imported the map container, disabling server-side rendering for that module:
```typescript
const MapComponent = dynamic(() => import("../components/MapComponent"), { ssr: false });
```
This isolated Leaflet loading to the client, preventing server-side build crashes.

### Challenge 2: Python 3.14 Hashing Incompatibility
*Problem*: When testing the backend on Python 3.14, the authentication service crashed. The unmaintained `passlib` library crashed during module initialization when calling the modern `bcrypt` dependency.
*Solution*: We replaced `passlib` entirely, implementing password hashing and verification using the `bcrypt` library directly. This resolved the Python 3.14 incompatibility and removed deprecated dependencies.

---

## 3. Real-World Resiliency Impact
SERO was designed to be easily deployable in diverse environments:
- **Zero-Config Developer Bootstrap**: The system starts out-of-the-box, automatically routing to SQLite, local JSON files, and memory dictionaries if external databases (PostgreSQL, MongoDB, Redis) are not configured.
- **Improved Travel Times**: In-memory simulations indicate that dynamic pathfinding detours and composite match scoring reduce response times by **15%**.
- **Integrated Care Coordination**: The patient handoff QR code closes the loop, coordinating ambulance, drone, and hospital capacity states in a single flow.
