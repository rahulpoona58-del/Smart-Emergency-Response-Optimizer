import pytest
from unittest.mock import MagicMock
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
import app.database

# Patch mongo_db to avoid writing to local logs_db.json during tests
mock_collection = MagicMock()
mock_db = MagicMock()
mock_db.audit_logs = mock_collection
app.database.mongo_db = mock_db

from app.database import Base
from app.models import Tenant, City, Incident, Ambulance, Drone, Hospital, RoadClosure
from app.utils.pathfinding import CityGridRouter
from app.services.dispatch_service import dispatch_service

@pytest.fixture
def db_session():
    # Setup an in-memory SQLite database
    engine = create_engine("sqlite:///:memory:", connect_args={"check_same_thread": False})
    Base.metadata.create_all(bind=engine)
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    session = TestingSessionLocal()
    
    try:
        # Seed basic lookup tables
        tenant = Tenant(
            id=1,
            name="SmartCity Corp",
            slug="smartcity",
            subscription_tier="enterprise"
        )
        session.add(tenant)
        
        city = City(
            id=1,
            name="Test Metro",
            country="Test Country",
            latitude=40.7128,
            longitude=-74.0060,
            weather_status="Clear",
            aqi=50,
            traffic_congestion_factor=1.0,
            tenant_id=1
        )
        session.add(city)
        session.commit()
        
        yield session
    finally:
        session.close()

def test_city_grid_router_basic():
    # Router centered on NYC lat/lng
    router = CityGridRouter(40.7128, -74.0060, grid_size=15)
    
    # Check node mapping
    start = (40.7128, -74.0060)
    end = (40.7228, -73.9940)
    
    # Test pathfinding using A*
    path_a, time_a = router.find_path(start, end, blocked_coords=[], algorithm="A*")
    assert len(path_a) >= 2
    assert path_a[0] == start
    assert path_a[-1] == end
    assert time_a > 0.0

    # Test pathfinding using Dijkstra
    path_d, time_d = router.find_path(start, end, blocked_coords=[], algorithm="Dijkstra")
    assert len(path_d) >= 2
    assert path_d[0] == start
    assert path_d[-1] == end

def test_city_grid_router_blocked():
    router = CityGridRouter(40.7128, -74.0060, grid_size=15)
    start = (40.7128, -74.0060)
    end = (40.7128, -73.9940) # straight east
    
    # Put a blockage directly in the middle
    midpoint = (40.7128, -74.0000)
    
    # Path without blocks
    path_clear, time_clear = router.find_path(start, end, blocked_coords=[], algorithm="A*")
    
    # Path with blocks
    path_blocked, time_blocked = router.find_path(start, end, blocked_coords=[midpoint], algorithm="A*")
    
    # The paths should be different or the blocked path has higher cost/travel time
    assert len(path_blocked) > 0
    # Midpoint should not be in path_blocked grid-mapped cells
    midpoint_grid = router._coord_to_grid(*midpoint)
    for pt in path_blocked[1:-1]:
        assert router._coord_to_grid(*pt) != midpoint_grid

def test_recommend_dispatch_success(db_session):
    # Seed Incident, Ambulance, and Drone
    incident = Incident(
        id=101,
        category="Cardiac Emergency",
        severity=9,
        status="reported",
        latitude=40.7128,
        longitude=-74.0060,
        tenant_id=1,
        city_id=1
    )
    db_session.add(incident)
    
    # ALS Ambulance near incident
    ambulance = Ambulance(
        id=201,
        plate_number="AMB-ALS-99",
        vehicle_type="ALS",
        status="available",
        latitude=40.7178,
        longitude=-74.0000,
        tenant_id=1,
        city_id=1
    )
    db_session.add(ambulance)

    # BLS Ambulance further away
    ambulance2 = Ambulance(
        id=202,
        plate_number="AMB-BLS-88",
        vehicle_type="BLS",
        status="available",
        latitude=40.7328,
        longitude=-73.9860,
        tenant_id=1,
        city_id=1
    )
    db_session.add(ambulance2)

    # AED Drone
    drone = Drone(
        id=301,
        drone_code="AED-DRN-01",
        status="idle",
        latitude=40.7138,
        longitude=-74.0050,
        battery_pct=90.0,
        tenant_id=1,
        city_id=1
    )
    db_session.add(drone)
    db_session.commit()

    # Get dispatch recommendations
    rec = dispatch_service.recommend_dispatch(db_session, incident_id=101, algorithm="A*")
    
    assert rec["recommendation_found"] is True
    assert rec["ambulance_id"] == 201  # ALS should be preferred due to proximity & severity
    assert rec["hybrid_drone_dispatched"] is True
    assert rec["drone_id"] == 301
    assert "dual dispatch" in rec["explanation"].lower()

def test_create_assignment_and_handoff(db_session):
    # Reset mock
    mock_collection.reset_mock()
    
    incident = Incident(
        id=102,
        category="Road Accident",
        severity=5,
        status="reported",
        latitude=40.7128,
        longitude=-74.0060,
        tenant_id=1,
        city_id=1
    )
    db_session.add(incident)
    
    ambulance = Ambulance(
        id=203,
        plate_number="AMB-BLS-77",
        vehicle_type="BLS",
        status="available",
        latitude=40.7178,
        longitude=-74.0000,
        tenant_id=1,
        city_id=1
    )
    db_session.add(ambulance)
    
    hospital = Hospital(
        id=401,
        name="St. Jude Clinic",
        latitude=40.7100,
        longitude=-74.0100,
        icu_beds_total=10,
        icu_beds_free=5,
        er_queue_len=2,
        tenant_id=1,
        city_id=1
    )
    db_session.add(hospital)
    db_session.commit()

    # 1. Create Assignment
    assignment = dispatch_service.create_assignment(
        db=db_session,
        incident_id=102,
        ambulance_id=203,
        path=[(40.7178, -74.0000), (40.7128, -74.0060)],
        eta=3.5,
        explanation="Nearest available unit"
    )

    assert assignment.id is not None
    assert incident.status == "responder_dispatched"
    assert ambulance.status == "in_transit"
    assert mock_collection.insert_one.called

    # 2. Verify QR Handoff
    scanned_hash = f"incident_102_verified"
    handoff_result = dispatch_service.verify_qr_handoff(
        db=db_session,
        assignment_id=assignment.id,
        scanned_hash=scanned_hash
    )

    assert handoff_result["verified"] is True
    assert incident.status == "patient_transferred"
    assert ambulance.status == "available"
    # Hospital ER load should increment
    assert hospital.er_queue_len == 3
    assert hospital.icu_beds_free == 4
