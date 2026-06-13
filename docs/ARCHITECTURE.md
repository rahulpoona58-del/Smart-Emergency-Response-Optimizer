# SERO System Architecture

Welcome to the architectural specification for the **Smart Emergency Response Optimizer (SERO)**, a next-generation Multi-Tenant AI Smart City Emergency Operating System. This document details the system design, communication flow, and data routing components.

## Architectural Overview

SERO is structured as a cloud-native, service-oriented system featuring:
1. **Frontend PWA Client**: A mobile-first Progressive Web App built with Next.js and TailwindCSS, incorporating real-time Leaflet map visuals and offline sync queue mechanics.
2. **Backend API Gateway & Coordinator Services**: Built with FastAPI, exposing secure endpoints protected by Token-Bucket rate limiters and multi-factor authentication (MFA).
3. **Hybrid AI/ML Engine**: Comprises predictive models (Random Forest, Logistic Regression, Gradient Boosting), a Reinforcement Learning (DQN/Q-Learning) dispatch optimization model, and a Federated Learning agent.
4. **Digital Twin Sync Daemon**: Runs telemetry simulations for ambulances, drones, and hospitals on a continuous background tick scheduler.
5. **Dual Database Tier**: Relational PostgreSQL database (backed up by a local SQLite fallback) for ACID transactions alongside MongoDB (backed up by local JSON files) for audit trail ingestion.

```mermaid
graph TD
    UserClient[Next.js PWA Client / Responder HUD]
    APIGateway[FastAPI Router Gateway]
    AuthMFA[MFA / JWT Token Guard]
    CacheLayer[(Redis / Memory Cache)]
    RelationalDB[(PostgreSQL / SQLite DB)]
    DocumentDB[(MongoDB / JSON Logs DB)]
    
    %% Core Services
    DispatchServ[Dispatch Optimization Engine]
    SimServ[Digital Twin Simulation Daemon]
    MLServ[ML Prediction & RL Lab]
    
    %% Connections
    UserClient -->|HTTPS / WSS| APIGateway
    APIGateway --> AuthMFA
    APIGateway --> DispatchServ
    APIGateway --> SimServ
    APIGateway --> MLServ
    
    DispatchServ -->|A* / Dijkstra routing| Pathfinding[Pathfinding & Road Closure Solver]
    DispatchServ -->|Read/Write state| RelationalDB
    DispatchServ -->|Log Audits| DocumentDB
    
    SimServ -->|Tick Updates| RelationalDB
    SimServ -->|Websocket broadcast| APIGateway
    
    MLServ -->|Prediction queries| Inference[ML Model Inference Registry]
    MLServ -->|Epoch benchmarks| RelationalDB
    
    APIGateway -->|Rate Limiting / Sessions| CacheLayer
```

---

## Key System Components

### 1. Web & Mobile Clients (Frontend PWA)
- **Tech Stack**: Next.js (TypeScript), React Context, Leaflet, TailwindCSS.
- **Service Worker (`sw.js`)**: Implements static asset caching strategies and intercept-based offline request queuing inside IndexDB/LocalStorage. It automatically replays queued responder status syncs when the network is restored.
- **Dynamic White-Labeling**: Translates the tenant properties (`primary_color`, `secondary_color`, logo URLs) fetched at login into dynamically injected CSS custom properties.

### 2. FastAPI Backend Engine
- **Asynchronous Loop**: Integrates uvicorn's event loop to support background simulation daemons.
- **WebSocket Manager**: Broadcasts live incident dispatches, responder coordinates, and telemetry updates to listening subscribers under specific city scopes.
- **Security Suite**: Incorporates JSON Web Tokens (JWT) for authentication, SHA-256 password hashing, TOTP verification routines, and a Redis-backed Token-Bucket rate limiter.

### 3. Smart City Dispatch Optimization
- Uses a hybrid routing grid centered on coordinate benchmarks.
- **A* Pathfinder**: Calculates grid-coordinate shortest paths incorporating blocked node arrays from reported `RoadClosure` models.
- **Multi-Criteria Score**: Evaluates skill alignment, distance, and user feedback history to pick the highest score match.
- **Hybrid Drone Coordination**: High-severity events trigger dual dispatches, launching aerial AED drones directly via linear air routes to arrive before ambulances.

### 4. Zero-Config Fallback Architecture
To enable seamless standalone runnability across varied environments (local development, test pipelines, and enterprise deployments), SERO implements adaptive database/cache routing:

| Dependency | Enterprise Mode | Local Development Fallback |
|---|---|---|
| **SQL Database** | PostgreSQL | SQLite in-memory or local file (`sero.db`) |
| **NoSQL Database** | MongoDB | Local JSON File database (`logs_db.json`) |
| **Caching / Store** | Redis | Thread-safe in-memory dictionary cache |
