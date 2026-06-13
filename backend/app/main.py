import asyncio
import logging
from fastapi import FastAPI, WebSocket, WebSocketDisconnect, Request, Response, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy.orm import Session
from typing import Dict, List, Set
from datetime import datetime

from app.config import settings
from app.database import engine, Base, SessionLocal
from app.utils.rate_limiter import is_rate_limited
from app.routers import auth, incidents, dispatch, predict, simulation, reports

# Setup logs
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# Initialize DB tables
try:
    Base.metadata.create_all(bind=engine)
    logger.info("Database tables initialized successfully.")
except Exception as e:
    logger.error(f"Error creating database tables: {e}")

# ==========================================
# WebSocket Connection Manager
# ==========================================
class WebSocketManager:
    def __init__(self):
        # Maps tenant_id to list of active websockets
        self.active_connections: Dict[int, Set[WebSocket]] = {}

    async def connect(self, websocket: WebSocket, tenant_id: int):
        await websocket.accept()
        if tenant_id not in self.active_connections:
            self.active_connections[tenant_id] = set()
        self.active_connections[tenant_id].add(websocket)
        logger.info(f"WebSocket client connected to tenant {tenant_id}")

    def disconnect(self, websocket: WebSocket, tenant_id: int):
        if tenant_id in self.active_connections:
            self.active_connections[tenant_id].discard(websocket)
            if not self.active_connections[tenant_id]:
                del self.active_connections[tenant_id]
        logger.info(f"WebSocket client disconnected from tenant {tenant_id}")

    async def broadcast_to_tenant(self, tenant_id: int, message: dict):
        if tenant_id in self.active_connections:
            # Create a list copy to prevent mutation during iteration
            for connection in list(self.active_connections[tenant_id]):
                try:
                    await connection.send_json(message)
                except Exception:
                    # Broken connection
                    self.disconnect(connection, tenant_id)

ws_manager = WebSocketManager()

# Link WS manager to routers requiring broadcast triggers
incidents.set_ws_manager(ws_manager)
dispatch.set_ws_manager(ws_manager)
simulation.set_ws_manager(ws_manager)

# ==========================================
# FastAPI Initialization
# ==========================================
app = FastAPI(
    title=settings.APP_NAME,
    description="Enterprise Multi-tenant Smart City Emergency Dispatch Operating System",
    version="2.0.0",
    docs_url="/api/docs",
    redoc_url="/api/redoc",
    openapi_url="/api/openapi.json"
)

# CORS configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Restrict in production
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Rate Limiting Middleware
@app.middleware("http")
async def rate_limiting_middleware(request: Request, call_next):
    # Bypass swagger docs and home
    path = request.url.path
    if path.startswith("/api/docs") or path.startswith("/api/redoc") or path == "/":
        return await call_next(request)
        
    client_ip = request.client.host if request.client else "127.0.0.1"
    if is_rate_limited(client_ip):
        return JSONResponse(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            content={"detail": "Too many requests. Rate limit window reached. Please slow down."}
        )
    return await call_next(request)

# Register routers
app.include_router(auth.router, prefix=settings.API_V1_STR)
app.include_router(incidents.router, prefix=settings.API_V1_STR)
app.include_router(dispatch.router, prefix=settings.API_V1_STR)
app.include_router(predict.router, prefix=settings.API_V1_STR)
app.include_router(simulation.router, prefix=settings.API_V1_STR)
app.include_router(reports.router, prefix=settings.API_V1_STR)


@app.get("/")
def home():
    return {
        "status": "online",
        "app": settings.APP_NAME,
        "api_docs": "/api/docs"
    }


@app.get("/health")
def health_check(db: Session = Depends(get_db)):
    """API Observability health-check endpoint."""
    db_status = "healthy"
    try:
        # Simple query validation
        db.execute(text("SELECT 1"))
    except Exception:
        db_status = "unhealthy"

    from app.cache import cache
    cache_status = "healthy"
    try:
        cache.set("health_test", "1", expire_seconds=5)
        if cache.get("health_test") != "1":
            cache_status = "unhealthy"
    except Exception:
        cache_status = "unhealthy"

    return {
        "status": "healthy" if db_status == "healthy" and cache_status == "healthy" else "degraded",
        "timestamp": datetime.utcnow().isoformat(),
        "services": {
            "relational_db": db_status,
            "nosql_db_fallback": "active (local json logs)",
            "cache_store": cache_status
        }
    }


# ==========================================
# WebSocket Endpoint Scoped by Tenant
# ==========================================
@app.websocket("/api/ws/{tenant_id}")
async def websocket_endpoint(websocket: WebSocket, tenant_id: int):
    await ws_manager.connect(websocket, tenant_id)
    try:
        while True:
            # Keep connection alive, listen for heartbeat
            data = await websocket.receive_text()
            await websocket.send_json({"type": "pong", "timestamp": datetime.utcnow().isoformat()})
    except WebSocketDisconnect:
        ws_manager.disconnect(websocket, tenant_id)
    except Exception as e:
        logger.error(f"WebSocket connection error: {e}")
        ws_manager.disconnect(websocket, tenant_id)


# ==========================================
# Background Simulation Tick Task
# ==========================================
async def start_background_simulation():
    """Asyncio background task executing telemetry simulation increments."""
    await asyncio.sleep(5)  # Let database initialize first
    db = SessionLocal()
    try:
        # Query active tenants and tick them
        from app.models.tenant import Tenant
        from app.services.simulation import simulation_service
        
        while True:
            try:
                tenants = db.query(Tenant).all()
                for tenant in tenants:
                    simulation_service.execute_simulation_tick(db, tenant.id)
                    # Broadcast telemetry change to sockets
                    await ws_manager.broadcast_to_tenant(tenant.id, {
                        "type": "telemetry_tick_updated",
                        "timestamp": datetime.utcnow().isoformat()
                    })
            except Exception as e:
                logger.error(f"Error in background simulation loop step: {e}")
            await asyncio.sleep(3)  # Tick every 3 seconds
    finally:
        db.close()


@app.on_event("startup")
async def startup_event():
    # Seed database
    db = SessionLocal()
    try:
        seed_database(db)
    finally:
        db.close()
        
    # Start background task
    asyncio.create_task(start_background_simulation())


# ==========================================
# Database Seeding Script (NYC, London, Paris)
# ==========================================
def seed_database(db: Session):
    """Pre-seeds standard tenants, users, cities, and available units."""
    from app.models.tenant import Tenant
    from app.models.user import User
    from app.models.city import City, TrafficSensor
    from app.models.ambulance import Ambulance
    from app.models.hospital import Hospital
    from app.models.drone import Drone
    from app.services.auth_service import auth_service
    
    # Check if seeded
    if db.query(Tenant).first():
        logger.info("Database already pre-seeded. Skipping.")
        return

    logger.info("Pre-seeding database with demo smart cities data...")

    # 1. Create Tenant
    tenant = Tenant(
        name="Global Resiliency Command",
        slug="sero-global",
        subscription_tier="premium",
        primary_color="#0f172a",
        secondary_color="#06b6d4",
        invitation_code="invite_sero"
    )
    db.add(tenant)
    db.commit()
    db.refresh(tenant)

    # 2. Create Users
    hashed_pwd = auth_service.get_password_hash("AdminPass123!")
    users_data = [
        {"email": "admin@sero.gov", "role": "superadmin"},
        {"email": "dispatcher@sero.gov", "role": "dispatcher"},
        {"email": "hospital@sero.gov", "role": "hospital_manager"},
        {"email": "responder@sero.gov", "role": "responder"}
    ]
    for u in users_data:
        user = User(
            email=u["email"],
            hashed_password=hashed_pwd,
            role=u["role"],
            tenant_id=tenant.id
        )
        db.add(user)

    # 3. Create Cities (New York, London, Paris)
    cities_data = [
        {"name": "New York City", "country": "United States", "lat": 40.7128, "lng": -74.0060},
        {"name": "London", "country": "United Kingdom", "lat": 51.5074, "lng": -0.1278},
        {"name": "Paris", "country": "France", "lat": 48.8566, "lng": 2.3522}
    ]
    cities = []
    for c in cities_data:
        city = City(
            name=c["name"],
            country=c["country"],
            latitude=c["lat"],
            longitude=c["lng"],
            tenant_id=tenant.id
        )
        db.add(city)
        db.commit()
        db.refresh(city)
        cities.append(city)

    # 4. Create Ambulances & Telemetry
    for city in cities:
        for idx in range(1, 6):
            amb = Ambulance(
                plate_number=f"{city.name[:3].upper()}-A{idx:02d}",
                vehicle_type="ALS" if idx <= 2 else "BLS",
                status="available",
                latitude=city.latitude + random.uniform(-0.015, 0.015),
                longitude=city.longitude + random.uniform(-0.02, 0.02),
                crew_skill_level="paramedic" if idx <= 2 else "emt",
                tenant_id=tenant.id,
                city_id=city.id
            )
            db.add(amb)

    # 5. Create Hospitals
    for city in cities:
        specialties = ["cardiology,trauma", "burns,general", "pediatrics,general"]
        for idx in range(1, 3):
            hosp = Hospital(
                name=f"{city.name} General Hospital #{idx}",
                latitude=city.latitude + random.uniform(-0.01, 0.01),
                longitude=city.longitude + random.uniform(-0.012, 0.012),
                specialties=specialties[idx-1],
                icu_beds_total=25,
                icu_beds_free=15,
                er_queue_len=3,
                tenant_id=tenant.id,
                city_id=city.id
            )
            db.add(hosp)

    # 6. Create Drones
    for city in cities:
        for idx in range(1, 4):
            drone = Drone(
                drone_code=f"DRN-{city.name[:3].upper()}-{idx:02d}",
                status="idle",
                latitude=city.latitude + random.uniform(-0.008, 0.008),
                longitude=city.longitude + random.uniform(-0.008, 0.008),
                payload_type="AED" if idx <= 2 else "First-Aid Kit",
                tenant_id=tenant.id,
                city_id=city.id
            )
            db.add(drone)

    # 7. Create Traffic Sensors
    for city in cities:
        for idx in range(1, 5):
            sensor = TrafficSensor(
                sensor_code=f"SEN-{city.name[:3].upper()}-{idx:02d}",
                latitude=city.latitude + random.uniform(-0.02, 0.02),
                longitude=city.longitude + random.uniform(-0.02, 0.02),
                congestion_index=1.0,
                city_id=city.id
            )
            db.add(sensor)

    db.commit()
    logger.info("Database seeding successfully completed.")

import random
from sqlalchemy import text
from app.database import get_db
