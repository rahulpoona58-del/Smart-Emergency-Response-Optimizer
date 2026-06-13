import json
import random
import logging
from datetime import datetime
from typing import List, Dict, Any, Tuple
from sqlalchemy.orm import Session
from app.models.incident import Incident
from app.models.ambulance import Ambulance
from app.models.hospital import Hospital
from app.models.drone import Drone
from app.models.city import TrafficSensor
from app.database import mongo_db

logger = logging.getLogger(__name__)

DISASTER_SCENARIOS = {
    "flood": {
        "category": "Natural Disaster",
        "severity": 8,
        "description": "Flash flooding in central low-lying sectors. Road closures active.",
        "incident_count": 12,
        "congestion_impact": 2.2
    },
    "earthquake": {
        "category": "Natural Disaster",
        "severity": 10,
        "description": "Magnitude 6.2 seismic alert. Structural collapses reported.",
        "incident_count": 25,
        "congestion_impact": 2.8
    },
    "chemical_leak": {
        "category": "Natural Disaster",
        "severity": 9,
        "description": "Industrial chemical spill in industrial zone. Inhalation hazards reported.",
        "incident_count": 8,
        "congestion_impact": 1.5
    },
    "stadium_collapse": {
        "category": "Medical Emergency",
        "severity": 9,
        "description": "Grandstand crowd crush and collapse at municipal stadium. Multi-casualty incident.",
        "incident_count": 15,
        "congestion_impact": 2.5
    },
    "highway_pileup": {
        "category": "Road Accident",
        "severity": 8,
        "description": "Multi-vehicle collision on highway. Multiple extractions required.",
        "incident_count": 10,
        "congestion_impact": 2.6
    }
}

class SimulationService:
    def trigger_disaster(self, db: Session, tenant_id: int, city_id: int, scenario_type: str) -> Dict[str, Any]:
        """
        Spawns coordinate incidents matching the disaster type,
        updates nearby traffic sensors (congestion propagation), and logs audit events.
        """
        scenario = DISASTER_SCENARIOS.get(scenario_type.lower())
        if not scenario:
            raise ValueError(f"Unknown disaster scenario: {scenario_type}")

        # Fetch city coordinates to center spawning bounding box
        from app.models.city import City
        city = db.query(City).filter(City.id == city_id).first()
        if not city:
            raise ValueError("City not found.")

        # Update city congestion factors (Impact Propagation)
        city.traffic_congestion_factor = min(3.0, city.traffic_congestion_factor * scenario["congestion_impact"])
        db.add(city)

        # Trigger traffic sensors update
        sensors = db.query(TrafficSensor).filter(TrafficSensor.city_id == city_id).all()
        for s in sensors:
            # Propagate congestion to sensors
            s.congestion_index = min(3.0, s.congestion_index * scenario["congestion_impact"])
            db.add(s)

        # Spawn synthetic incidents confined within grid steps (+/- 0.03 deg)
        spawned_incidents = []
        for i in range(scenario["incident_count"]):
            lat_offset = random.uniform(-0.025, 0.025)
            lng_offset = random.uniform(-0.03, 0.03)
            
            inc_data = {
                "category": scenario["category"],
                "severity": random.randint(scenario["severity"] - 1, min(10, scenario["severity"] + 1)),
                "status": "reported",
                "latitude": city.latitude + lat_offset,
                "longitude": city.longitude + lng_offset,
                "address": f"Sector {random.randint(1, 12)} Grid Alert",
                "description": f"Cascading report linked to primary {scenario_type} event.",
                "tenant_id": tenant_id,
                "city_id": city_id
            }
            
            incident = Incident(**inc_data)
            db.add(incident)
            db.commit()
            db.refresh(incident)
            spawned_incidents.append(incident.id)

        # Log simulation event to MongoDB JSON DB for Time-Travel replayer
        mongo_db.simulation_events.insert_one({
            "event_type": scenario_type,
            "city_name": city.name,
            "incidents_spawned": len(spawned_incidents),
            "timestamp": datetime.utcnow().isoformat(),
            "tenant_id": tenant_id
        })

        return {
            "scenario": scenario_type,
            "severity": scenario["severity"],
            "description": scenario["description"],
            "incidents_created_count": len(spawned_incidents),
            "spawned_ids": spawned_incidents,
            "congestion_index": city.traffic_congestion_factor
        }

    # ==========================================
    # Background Simulation Telemetry Loop
    # ==========================================
    def execute_simulation_tick(self, db: Session, tenant_id: int):
        """
        Simulates live movements and telemetry depletion for a single clock step.
        - Moves ambulances along their paths.
        - Drones fly linear coordinates, deplete batteries, recharge.
        - Hospitals reduce/increase waiting queues.
        """
        # 1. Update Ambulances along path
        from app.models.ai_coordinator import Assignment
        active_assignments = db.query(Assignment).join(Incident).filter(
            Incident.tenant_id == tenant_id,
            Incident.status.in_(["responder_dispatched", "on_scene"])
        ).all()

        for assign in active_assignments:
            amb = assign.ambulance
            inc = assign.incident
            
            if not amb or not assign.travel_path_json:
                continue

            try:
                path = json.loads(assign.travel_path_json)
                if len(path) > 1:
                    # Move ambulance coordinate one step closer to the next coordinate on path
                    current_idx = 0
                    # Check distance to see where we are on path
                    for idx, pt in enumerate(path):
                        dist = (amb.latitude - pt[0])**2 + (amb.longitude - pt[1])**2
                        if dist < 0.0001:
                            current_idx = idx
                    
                    if current_idx < len(path) - 1:
                        # Move to next node
                        next_node = path[current_idx + 1]
                        amb.latitude = next_node[0]
                        amb.longitude = next_node[1]
                        amb.status = "in_transit"
                        amb.speed_kmh = 60.0
                        amb.fuel_level = max(0.0, amb.fuel_level - 0.5)  # Burn fuel
                        amb.oxygen_pressure_psi = max(200.0, amb.oxygen_pressure_psi - 5.0)  # use O2
                    else:
                        # Arrived
                        amb.status = "on_scene"
                        amb.speed_kmh = 0.0
                        inc.status = "on_scene"
                        db.add(inc)
                    
                    db.add(amb)
            except Exception as e:
                logger.error(f"Error updating ambulance simulation tick: {e}")

        # 2. Update Drone telemetry
        drones = db.query(Drone).filter(Drone.tenant_id == tenant_id).all()
        for d in drones:
            if d.status == "in_transit":
                d.battery_pct = max(0.0, d.battery_pct - 1.5)  # drain
                if d.battery_pct < 20.0:
                    d.status = "returning"
                db.add(d)
            elif d.status == "returning":
                d.battery_pct = max(0.0, d.battery_pct - 1.0)  # returning drain
                # Return home to mock base coords (City center coordinates)
                city = d.city
                dist_home = (d.latitude - city.latitude)**2 + (d.longitude - city.longitude)**2
                if dist_home < 0.0001:
                    d.status = "charging"
                else:
                    # step closer
                    d.latitude = d.latitude + (city.latitude - d.latitude) * 0.3
                    d.longitude = d.longitude + (city.longitude - d.longitude) * 0.3
                db.add(d)
            elif d.status == "charging":
                d.battery_pct = min(100.0, d.battery_pct + 5.0)  # charge
                if d.battery_pct >= 100.0:
                    d.status = "idle"
                db.add(d)

        # 3. Simulate Hospital occupancy easing (patients resolved)
        hospitals = db.query(Hospital).filter(Hospital.tenant_id == tenant_id).all()
        for h in hospitals:
            if h.er_queue_len > 0 and random.random() > 0.6:
                h.er_queue_len -= 1
                if h.icu_beds_free < h.icu_beds_total:
                    h.icu_beds_free += 1
                db.add(h)

        db.commit()

        # 4. Save Digital Twin Snapshot for time-travel slider
        # Fetch current state details
        snap_incidents = db.query(Incident).filter(Incident.tenant_id == tenant_id, Incident.status != "resolved").all()
        snap_ambulances = db.query(Ambulance).filter(Ambulance.tenant_id == tenant_id).all()
        snap_drones = db.query(Drone).filter(Drone.tenant_id == tenant_id).all()

        snapshot = {
            "timestamp": datetime.utcnow().isoformat(),
            "tenant_id": tenant_id,
            "incidents": [{"id": i.id, "lat": i.latitude, "lng": i.longitude, "status": i.status} for i in snap_incidents],
            "ambulances": [{"id": a.id, "lat": a.latitude, "lng": a.longitude, "status": a.status, "fuel": a.fuel_level, "battery": a.battery_level} for a in snap_ambulances],
            "drones": [{"id": dr.id, "lat": dr.latitude, "lng": dr.longitude, "status": dr.status, "battery": dr.battery_pct} for dr in snap_drones]
        }
        mongo_db.digital_twin_snapshots.insert_one(snapshot)

    def get_time_travel_snapshots(self, tenant_id: int, limit: int = 50) -> List[Dict[str, Any]]:
        """Returns historical snapshots sorted by time for timeline replayer."""
        snapshots = mongo_db.digital_twin_snapshots.find({"tenant_id": tenant_id})
        # Sort by timestamp ascending
        sorted_snaps = sorted(snapshots, key=lambda x: x["timestamp"])
        return sorted_snaps[-limit:]

simulation_service = SimulationService()
