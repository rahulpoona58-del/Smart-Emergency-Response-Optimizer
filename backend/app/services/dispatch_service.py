import json
import logging
import math
from datetime import datetime
from typing import List, Tuple, Dict, Any, Optional
from sqlalchemy.orm import Session
from app.models.incident import Incident
from app.models.ambulance import Ambulance
from app.models.hospital import Hospital
from app.models.drone import Drone
from app.models.ai_coordinator import Assignment, AICoordinatorFeedback
from app.models.city import RoadClosure
from app.utils.pathfinding import CityGridRouter
from app.cache import cache

logger = logging.getLogger(__name__)

class DispatchService:
    def _get_active_road_closures(self, db: Session, city_id: int) -> List[Tuple[float, float]]:
        closures = db.query(RoadClosure).filter(RoadClosure.city_id == city_id).all()
        return [(c.latitude, c.longitude) for c in closures]

    def _get_adaptive_multiplier(self, tenant_id: int, ambulance_id: int) -> float:
        """
        Retrieves user feedback adjustments from cache.
        If a user has repeatedly accepted an ambulance, its dispatch score gets a boost.
        If they rejected it, it gets a penalty.
        """
        multiplier_key = f"tenant_{tenant_id}_amb_{ambulance_id}_multiplier"
        val = cache.get(multiplier_key)
        return float(val) if val else 1.0

    def recommend_dispatch(self, db: Session, incident_id: int, algorithm: str = "A*") -> Dict[str, Any]:
        """
        Recommends optimal ambulance and (optional) medical drone for an incident.
        Uses multi-criteria optimization weights.
        """
        incident = db.query(Incident).filter(Incident.id == incident_id).first()
        if not incident:
            raise ValueError(f"Incident with ID {incident_id} not found.")

        # Check tenant quotas (SaaS limit verification)
        tenant = incident.tenant
        max_quota = 5 if tenant.subscription_tier == "basic" else 50 if tenant.subscription_tier == "premium" else 999999
        active_ambulance_count = db.query(Ambulance).filter(
            Ambulance.tenant_id == incident.tenant_id,
            Ambulance.status != "maintenance"
        ).count()
        
        # Scope available ambulances in the specific city
        ambulances = db.query(Ambulance).filter(
            Ambulance.tenant_id == incident.tenant_id,
            Ambulance.city_id == incident.city_id,
            Ambulance.status == "available"
        ).all()

        if not ambulances:
            return {
                "incident_id": incident_id,
                "recommendation_found": False,
                "message": "No nearby ambulances are available. Alert escalated to regional control.",
                "quota_status": {"active": active_ambulance_count, "max": max_quota}
            }

        # Initialize Grid Router centered on city coordinates
        city = incident.city
        router = CityGridRouter(city.latitude, city.longitude)
        blocked_points = self._get_active_road_closures(db, incident.city_id)

        # Multi-Criteria Scoring Loop
        recommendations = []
        for amb in ambulances:
            # 1. Pathfinding travel time (avoiding road closures)
            path, travel_time = router.find_path(
                start_coord=(amb.latitude, amb.longitude),
                end_coord=(incident.latitude, incident.longitude),
                blocked_coords=blocked_points,
                algorithm=algorithm
            )
            
            # Apply traffic congestion factor
            traffic_delay = travel_time * (city.traffic_congestion_factor - 1.0) * 0.5
            total_est_time = travel_time + traffic_delay

            # 2. Skill level suitability
            skill_score = 1.0
            if incident.severity >= 7:
                # Severity >= 7 requires ALS ambulance & Paramedics
                if amb.vehicle_type == "ALS":
                    skill_score = 1.2
                else:
                    skill_score = 0.8  # Penalty if only BLS available for severe calls
            
            # 3. Adaptive learning multiplier (User Accept/Reject weight)
            adaptive_mult = self._get_adaptive_multiplier(incident.tenant_id, amb.id)

            # Composite Matching Score (Lower is better travel-wise, higher skill/adaptive is better matching)
            # Match score = suitability / (total_travel_time * adaptive)
            match_score = (skill_score * adaptive_mult) / max(1.0, total_est_time)
            
            recommendations.append({
                "ambulance": amb,
                "path": path,
                "travel_time": round(total_est_time, 2),
                "match_score": match_score
            })

        # Sort recommendations by highest match score
        recommendations.sort(key=lambda x: x["match_score"], reverse=True)
        best = recommendations[0]
        best_amb = best["ambulance"]

        # Explainable AI (XAI) output construction
        skill_text = "advanced ALS life support support" if best_amb.vehicle_type == "ALS" else "basic support support"
        xai_explanation = (
            f"Ambulance {best_amb.plate_number} was selected as the optimal dispatch unit because it has the "
            f"shortest calculated travel time ({best["travel_time"]} min) using the {algorithm} algorithm and holds "
            f"{skill_text} crew skills (Match index: {round(best["match_score"], 2)})."
        )

        # Confidence rating scaled (0.0 to 1.0)
        confidence = min(1.0, max(0.1, best["match_score"] / 1.5))

        response = {
            "incident_id": incident_id,
            "recommendation_found": True,
            "ambulance_id": best_amb.id,
            "plate_number": best_amb.plate_number,
            "vehicle_type": best_amb.vehicle_type,
            "eta_minutes": best["travel_time"],
            "confidence_score": round(confidence, 2),
            "explanation": xai_explanation,
            "path": best["path"],
            "algorithm_used": algorithm,
            "hybrid_drone_dispatched": False,
            "quota_status": {"active": active_ambulance_count, "max": max_quota}
        }

        # ==========================================
        # Hybrid Drone Coordination Module
        # ==========================================
        if incident.severity >= 8:
            # High severity incidents (cardiac, accidents) trigger AED drone support
            drones = db.query(Drone).filter(
                Drone.tenant_id == incident.tenant_id,
                Drone.city_id == incident.city_id,
                Drone.status == "idle",
                Drone.battery_pct > 30.0
            ).all()

            if drones:
                # Find drone with shortest linear distance (bypassing roads)
                best_drone = None
                shortest_dist = float("inf")
                for d in drones:
                    dist = math.sqrt((d.latitude - incident.latitude)**2 + (d.longitude - incident.longitude)**2)
                    if dist < shortest_dist:
                        shortest_dist = dist
                        best_drone = d

                if best_drone:
                    # Drone linear travel time calculation (speed approx 60km/h -> 1km in 1min)
                    drone_speed_deg = 0.01  # degree speed per minute
                    linear_time = shortest_dist / drone_speed_deg
                    
                    response["hybrid_drone_dispatched"] = True
                    response["drone_id"] = best_drone.id
                    response["drone_code"] = best_drone.drone_code
                    response["drone_eta_minutes"] = round(max(0.5, linear_time), 2)
                    response["drone_path"] = [(best_drone.latitude, best_drone.longitude), (incident.latitude, incident.longitude)]
                    
                    response["explanation"] += (
                        f" Dual dispatch activated: AED support drone {best_drone.drone_code} is launched "
                        f"via air flight coordinate path to arrive in {response["drone_eta_minutes"]} min."
                    )

        return response

    def create_assignment(self, db: Session, incident_id: int, ambulance_id: int, drone_id: Optional[int] = None, path: list = None, eta: float = 0.0, explanation: str = "") -> Assignment:
        """Saves assignment logs and updates vehicles states."""
        incident = db.query(Incident).filter(Incident.id == incident_id).first()
        ambulance = db.query(Ambulance).filter(Ambulance.id == ambulance_id).first()
        
        if not incident or not ambulance:
            raise ValueError("Invalid incident or ambulance ID.")

        # Update Ambulance Status
        ambulance.status = "in_transit"
        incident.status = "responder_dispatched"
        incident.assigned_ambulance_id = ambulance_id
        
        db.add(ambulance)
        db.add(incident)

        drone_code = None
        if drone_id:
            drone = db.query(Drone).filter(Drone.id == drone_id).first()
            if drone:
                drone.status = "in_transit"
                db.add(drone)
                drone_code = drone.drone_code

        # Save Assignment
        assignment_data = {
            "incident_id": incident_id,
            "ambulance_id": ambulance_id,
            "drone_id": drone_id,
            "travel_path_json": json.dumps(path),
            "estimated_travel_time": eta,
            "dispatch_reason": explanation
        }
        
        assignment = Assignment(**assignment_data)
        db.add(assignment)
        db.commit()
        db.refresh(assignment)

        # Log audit trail to NoSQL local JSON
        from app.database import mongo_db
        mongo_db.audit_logs.insert_one({
            "action": "incident_dispatched",
            "incident_id": incident_id,
            "ambulance_plate": ambulance.plate_number,
            "drone_code": drone_code,
            "timestamp": datetime.utcnow().isoformat(),
            "tenant_id": incident.tenant_id
        })

        return assignment

    def verify_qr_handoff(self, db: Session, assignment_id: int, scanned_hash: str) -> Dict[str, Any]:
        """
        Validates QR code details scan on hospital admin device.
        Updates ambulance to available and increments hospital capacity index.
        """
        assignment = db.query(Assignment).filter(Assignment.id == assignment_id).first()
        if not assignment:
            return {"verified": False, "message": "Invalid assignment ID."}

        incident = assignment.incident
        
        # Expected hash verification: "incident_<id>_verified"
        expected_hash = f"incident_{incident.id}_verified"
        if scanned_hash != expected_hash:
            return {"verified": False, "message": "QR Signature validation failed."}

        # Complete Handoff updates
        incident.status = "patient_transferred"
        
        # Free up ambulance
        if assignment.ambulance:
            assignment.ambulance.status = "available"
            db.add(assignment.ambulance)

        # Free up drone
        if assignment.drone:
            assignment.drone.status = "returning"
            db.add(assignment.drone)

        # Allocate patient to closest hospital and increment ER load
        hospital = db.query(Hospital).filter(
            Hospital.tenant_id == incident.tenant_id,
            Hospital.city_id == incident.city_id
        ).first()  # Mock selects first hospital for simplicity
        
        if hospital:
            hospital.er_queue_len += 1
            if hospital.icu_beds_free > 0:
                hospital.icu_beds_free -= 1
            incident.assigned_hospital_id = hospital.id
            db.add(hospital)

        db.add(incident)
        db.commit()

        # Log audit
        from app.database import mongo_db
        mongo_db.audit_logs.insert_one({
            "action": "qr_patient_transferred",
            "incident_id": incident.id,
            "hospital_name": hospital.name if hospital else "Unknown",
            "timestamp": datetime.utcnow().isoformat(),
            "tenant_id": incident.tenant_id
        })

        return {
            "verified": True, 
            "message": "Patient handoff verified. Ambulance released. Hospital ER occupancy updated.",
            "hospital_name": hospital.name if hospital else "None"
        }

dispatch_service = DispatchService()
