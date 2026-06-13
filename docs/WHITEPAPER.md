# SERO Enterprise Whitepaper: SaaS Architecture & Compliance

This whitepaper outlines the enterprise readiness, multi-tenancy scaling model, security parameters, and data compliance standards of the **Smart Emergency Response Optimizer (SERO)**.

---

## 1. Multi-Tenant Architectural Isolation

SERO employs a multi-tenant software-as-a-service (SaaS) architecture, allowing multiple municipalities to operate on a shared infrastructure instance while maintaining logical isolation.

```mermaid
graph LR
    SubdomainA[nyc.sero.gov] -->|Tenant Header| Gateway[FastAPI API Gateway]
    SubdomainB[london.sero.gov] -->|Tenant Header| Gateway
    Gateway -->|tenant_id Isolation| PostgreSQL[(Shared PostgreSQL DB)]
```

### Logical Database Isolation
Every database table is partitioned using a `tenant_id` foreign key. The backend implements query-level isolation filters:
- Upon authentication, the client is issued a cryptographically signed JWT token containing the tenant identifier claim.
- All subsequent database queries construct filter clauses restricting operations to matching tenant identifiers:
  ```python
  query = db.query(Incident).filter(Incident.tenant_id == current_user.tenant_id)
  ```
- This prevent cross-tenant data leaks while keeping server hosting overhead low.

---

## 2. SaaS Billing & Subscription Management

The billing module integrates with Stripe to enforce tier boundaries based on active metrics:

| Subscription Tier | Monthly Price | Max Active Ambulances | Max AI Copilot Queries | SLA Guarantee |
|---|---|---|---|---|
| **Basic** | \$9,000 | 5 | 1,000 / month | 99.9% uptime |
| **Premium** | \$25,000 | 50 | 10,000 / month | 99.95% uptime |
| **Enterprise** | Custom | Unlimited | Unlimited | 99.99% uptime |

### Quota Enforcement Middleware
- The dispatch service validates vehicle allocations against the tenant's tier limits.
- If a tenant exceeds their active vehicle quota, the API returns a `403 Forbidden` error with upgrade instructions, prompting subscription tier conversions.

---

## 3. Data Privacy & Legal Compliance

Emergency response platforms handle personally identifiable information (PII) and protected health information (PHI), requiring compliance with strict regulatory frameworks:

### HIPAA (Health Insurance Portability and Accountability Act)
- **Encryption in Transit**: All API traffic is encrypted using TLS 1.3. WebSockets run over Secure WebSockets (WSS).
- **Encryption at Rest**: Databases are encrypted using AES-256.
- **Audit Trails**: Changes to incident records (status updates, vehicle assignments) are recorded in the MongoDB audit database with timestamped user session details, creating a tamper-resistant ledger.

### GDPR (General Data Protection Regulation)
- **Data Minimization**: Patient information is limited to geographic coordinates, emergency type, and severity.
- **Right to Erasure**: Hard-delete routes scrub dispatcher and session records when requested.
- **Geographic Data Residency**: By configuring Kubernetes affinity rules and isolated PostgreSQL instances, database files for European cities can be pinned to regional European cloud data centers.
