# SERO Technical Interview Prep: Top Questions & Answers

This document compiles technical questions and answers designed for FAANG-level engineering interviews.

---

## 1. System Design & Microservices Architecture

### Q1: How does SERO handle multi-tenancy?
**Answer**: SERO uses a logical database partitioning model. A shared database schema is used for all tenants, with each tenant-specific table including a `tenant_id` foreign key. Query-level isolation filters ensure that users can only access data matching their organization's `tenant_id`. This approach maximizes resource utilization and simplifies database maintenance, while caching session tokens in Redis maintains low lookup latencies.

### Q2: What are the trade-offs of logical database partitioning?
**Answer**:
- **Pros**: Lower operational cost, simplified schema migrations, and high resource utilization.
- **Cons**: Increased risk of cross-tenant data leaks if queries lack filters, and potential database degradation if a single tenant dominates resource usage (noisy neighbor problem).
- **Mitigation**: We implement strict query validation filters at the ORM layer, enforce database indexing, and configure rate limiters per tenant.

---

## 2. Authentication & Security

### Q3: How is TOTP MFA verified securely?
**Answer**: MFA verification calculates the TOTP index based on a shared 16-character base32 secret and the current Unix time step:
$$\text{Time Step} = \lfloor \frac{\text{Unix Time}}{30} \rfloor$$
The server compares the client's code against time-hashed keys for steps $T-1$, $T$, and $T+1$ to allow a 30-second window of tolerance for network delay or clock drift.

### Q4: How does session tracking enable remote revocation?
**Answer**: Each login request creates a unique session token that is stored in the database. Outgoing JWT tokens include this session token as a claim. For each authenticated request, the server verifies that the session token exists and is active in the database. If a session is deleted, subsequent requests using that token are rejected, enabling remote session revocation.

---

## 3. Algorithms & Pathfinding

### Q5: Why is $A^*$ chosen over Dijkstra for vehicle routing?
**Answer**: While both algorithms find shortest paths, $A^*$ uses a heuristic function estimating the distance to the target, prioritizing nodes that lie in the direction of the destination. This reduces search node expansions by over 70% compared to Dijkstra, minimizing CPU usage and API response times.

### Q6: How does the pathfinder route around road blocks?
**Answer**: Road closure coordinates map directly to grid nodes. During pathfinding, the adjacency generator drops connections to closed nodes, forcing the solver to route around blocks.
