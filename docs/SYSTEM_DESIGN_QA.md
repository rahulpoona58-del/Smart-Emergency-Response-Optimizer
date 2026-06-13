# SERO System Design Q&A (Architectural Scenarios)

This document addresses system design scaling questions, database failovers, and telemetry loops for **Smart Emergency Response Optimizer (SERO)**.

---

## Scenario 1: Scaling to 100k Vehicles & 1M Daily Requests

### Q: How would you scale the current architecture to support 100,000 active vehicles and 1 million daily requests?
**Answer**:
1. **Stateless Gateway Scaling**: Run the FastAPI API server in multiple Kubernetes pods behind an Nginx or AWS ALB load balancer. Configure Horizontal Pod Autoscalers (HPA) to scale pods based on CPU and memory thresholds.
2. **Database Read/Write Separation**: Migrate the relational database to a primary-replica cluster (e.g., AWS Aurora PostgreSQL). Direct write operations (incidents creation, vehicle allocations) to the primary node and distribute read operations (dashboards, reports) across read replicas.
3. **Caching Stratification**: Cache vehicle telemetry in Redis using geo-spatial index keys (`GEOADD`), offloading location queries from the relational database.
4. **WebSocket Federation**: Configure a Redis Pub/Sub message broker to sync websocket updates across all API gateway instances.

---

## Scenario 2: High Availability (99.99% Uptime)

### Q: How would you design the database and cache layers to survive data center outages?
**Answer**:
1. **Multi-Region Replication**: Deploy PostgreSQL in a multi-region configuration with active-passive replication. Use tools like PgBouncer for connection pooling and automated failovers.
2. **NoSQL Log Sharding**: Configure MongoDB in a multi-node replica set distributed across different availability zones.
3. **Redis Sentinel/Cluster**: Run Redis in Sentinel or Cluster mode with primary-replica nodes distributed across availability zones, enabling automatic failover within 10 seconds.

---

## Scenario 3: Real-Time Telemetry Pipeline

### Q: How does the telemetry pipeline ingest and distribute coordinate ticks?
**Answer**:

```mermaid
sequenceDiagram
    participant V as Vehicle GPS
    participant G as API Gateway
    participant K as Kafka Broker
    participant W as WebSocket Clients
    participant M as MongoDB Logs

    V->>G: POST /api/simulation/telemetry (GPS Ticks)
    G->>K: Publish telemetry event
    K->>W: Consumer broadcasts to WebSockets
    K->>M: Consumer logs to NoSQL Audit DB
```

1. **Ingestion**: Vehicle GPS coordinates are ingested via a REST endpoint.
2. **Buffering**: To prevent write bottlenecks, ticks are pushed to an event broker like Apache Kafka or AWS Kinesis.
3. **Distribution**: Consumer groups read ticks from the broker, broadcasting updates to WebSocket clients and logging raw telemetry data to MongoDB.
4. **Database Archiving**: Historic coordinates are archived in cold storage (e.g., AWS S3/Glacier) after 30 days to limit database growth.
