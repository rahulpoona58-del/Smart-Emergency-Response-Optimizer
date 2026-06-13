# SERO Relational Database Schema (ERD)

This document describes the relational database schema of the **Smart Emergency Response Optimizer (SERO)**. The schema is built on top of a multi-tenant structure, where almost all transactional models are partitioned by a `tenant_id` foreign key.

## Entity Relationship Diagram (ERD)

The following Mermaid diagram maps out the relationships, key fields, and foreign constraints within the system:

```mermaid
erDiagram
    TENANTS ||--o{ CITIES : manages
    TENANTS ||--o{ USERS : owns
    TENANTS ||--o{ INCIDENTS : tracks
    TENANTS ||--o{ AMBULANCES : deploys
    TENANTS ||--o{ DRONES : deploys
    TENANTS ||--o{ HOSPITALS : governs
    TENANTS ||--o{ AI_FEEDBACKS : registers

    CITIES ||--o{ ROAD_CLOSURES : blocks
    CITIES ||--o{ TRAFFIC_SENSORS : monitors
    CITIES ||--o{ INCIDENTS : occurs_in
    CITIES ||--o{ AMBULANCES : operates_in
    CITIES ||--o{ DRONES : operates_in
    CITIES ||--o{ HOSPITALS : operates_in

    USERS ||--o{ USER_SESSIONS : maintains
    
    INCIDENTS ||--o{ ASSIGNMENTS : triggers
    INCIDENTS }o--|| AMBULANCES : assigned_to
    INCIDENTS }o--|| HOSPITALS : transported_to
    
    ASSIGNMENTS }o--|| AMBULANCES : assigns
    ASSIGNMENTS }o--|| DRONES : assigns

    TENANTS {
        int id PK
        string name
        string slug UK
        string subscription_tier
        string primary_color
        string secondary_color
        string logo_url
        string invitation_code
    }

    USERS {
        int id PK
        string email UK
        string password_hash
        string role
        string mfa_secret
        boolean mfa_enabled
        int tenant_id FK
    }

    USER_SESSIONS {
        int id PK
        string token UK
        datetime expires_at
        string ip_address
        string user_agent
        boolean is_active
        int user_id FK
    }

    CITIES {
        int id PK
        string name
        string country
        float latitude
        float longitude
        string weather_status
        int aqi
        float traffic_congestion_factor
        int tenant_id FK
    }

    ROAD_CLOSURES {
        int id PK
        string description
        float latitude
        float longitude
        float radius_meters
        datetime created_at
        int city_id FK
    }

    TRAFFIC_SENSORS {
        int id PK
        string sensor_code UK
        float latitude
        float longitude
        float congestion_index
        datetime last_updated
        int city_id FK
    }

    INCIDENTS {
        int id PK
        string category
        int severity
        string status
        float latitude
        float longitude
        string address
        string description
        datetime created_at
        datetime resolved_at
        int tenant_id FK
        int city_id FK
        int assigned_ambulance_id FK
        int assigned_hospital_id FK
    }

    AMBULANCES {
        int id PK
        string plate_number UK
        string vehicle_type
        string status
        float latitude
        float longitude
        string crew_skill_level
        float battery_level
        float fuel_level
        float oxygen_pressure_psi
        float engine_temperature
        float speed_kmh
        datetime last_telemetry_update
        int tenant_id FK
        int city_id FK
    }

    DRONES {
        int id PK
        string drone_code UK
        string status
        float latitude
        float longitude
        float battery_pct
        string payload_type
        int maintenance_cycles
        datetime last_update
        int tenant_id FK
        int city_id FK
    }

    HOSPITALS {
        int id PK
        string name
        float latitude
        float longitude
        string specialties
        int icu_beds_total
        int icu_beds_free
        int er_queue_len
        int ventilators_total
        int ventilators_free
        int average_waiting_time_mins
        datetime last_sensor_update
        int tenant_id FK
        int city_id FK
    }

    ASSIGNMENTS {
        int id PK
        text travel_path_json
        float estimated_travel_time
        float actual_travel_time
        float confidence_score
        text dispatch_reason
        datetime created_at
        int incident_id FK
        int ambulance_id FK
        int drone_id FK
    }
```

---

## Model Descriptions & Constraints

### 1. Multi-Tenant Scoping (`tenants`)
- All user requests, incidents, and vehicles belong to a Tenant.
- The `slug` column is used for vanity subdomains or identification headers in requests.
- Custom colors (`primary_color`, `secondary_color`) enable SaaS branding dynamically.

### 2. User & Session tracking (`users`, `user_sessions`)
- **MFA Security**: Secure 16-character keys are stored in `mfa_secret` with a boolean toggle `mfa_enabled` to enforce secondary verification layers.
- **Session Trackers**: The `user_sessions` table acts as a whitelist validation ledger to log IP addresses and user agents, supporting session revocation capabilities from the dashboard.

### 3. Grid Coordinates & City Models (`cities`, `road_closures`, `traffic_sensors`)
- Active blockages are loaded from `road_closures` to recalculate grid node edges during dispatch pathfinding.
- Live telemetry feeds from `traffic_sensors` affect travel time calculations by altering the parent city's `traffic_congestion_factor`.
