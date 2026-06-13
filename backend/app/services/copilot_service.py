import json
import logging
from datetime import datetime, timedelta
from sqlalchemy.orm import Session
from app.models.incident import Incident
from app.models.ambulance import Ambulance
from app.models.hospital import Hospital
from app.models.drone import Drone
from app.models.ai_coordinator import AICoordinatorFeedback, Assignment
from app.cache import cache

logger = logging.getLogger(__name__)

class CopilotService:
    def process_chat(self, db: Session, tenant_id: int, message: str) -> str:
        """
        State-Aware Local NLP Simulator.
        Parses keywords to query the database live and format contextual markdown answers.
        """
        msg_lower = message.lower()

        # Intent 1: Why was Ambulance selected?
        if "why was" in msg_lower and "selected" in msg_lower:
            # Try to extract plate number, e.g. "A12" or "A-12"
            words = msg_lower.split()
            plate = None
            for w in words:
                if len(w) >= 3 and (w.startswith("a") or w.startswith("b")):
                    plate = w.upper()
                    break
            
            if plate:
                # Find matching ambulance
                amb = db.query(Ambulance).filter(
                    Ambulance.tenant_id == tenant_id,
                    Ambulance.plate_number.like(f"%{plate}%")
                ).first()
                if amb:
                    assign = db.query(Assignment).filter(Assignment.ambulance_id == amb.id).order_name = "assignments.created_at"
                    # Find latest assignment
                    latest_assign = db.query(Assignment).filter(Assignment.ambulance_id == amb.id).order_by(Assignment.created_at.desc()).first()
                    if latest_assign:
                        return (
                            f"### AI Coordinator Explanation\n"
                            f"Ambulance **{amb.plate_number}** was assigned to Incident #{latest_assign.incident_id} at {latest_assign.created_at.strftime('%H:%M:%S')}.\n\n"
                            f"**Reasoning:** {latest_assign.dispatch_reason}\n\n"
                            f"**Estimated travel time:** {latest_assign.estimated_travel_time} minutes. Confidence index: {latest_assign.confidence_score}."
                        )
            return (
                "Could you specify the ambulance plate number? (e.g. 'Why was Ambulance A12 selected?'). "
                "I will query its latest dispatch log to display the pathfinding optimization score."
            )

        # Intent 2: Hospital overloading / capacity warnings
        elif "overload" in msg_lower or "capacity" in msg_lower or "hospital" in msg_lower:
            hospitals = db.query(Hospital).filter(Hospital.tenant_id == tenant_id).all()
            if not hospitals:
                return "No hospitals registered in your city database."
            
            overloaded = []
            for h in hospitals:
                pct_full = ((h.icu_beds_total - h.icu_beds_free) / h.icu_beds_total) * 100 if h.icu_beds_total > 0 else 0
                if pct_full >= 80 or h.er_queue_len > 8:
                    overloaded.append(f"- **{h.name}**: ICU at **{round(pct_full, 1)}%** occupancy, ER Queue: **{h.er_queue_len}** patients. *(Overcrowd probability: {round(pct_full * 0.95, 1)}%)*")

            if overloaded:
                warning_list = "\n".join(overloaded)
                return (
                    f"### Hospital Occupancy Forecast\n"
                    f"The following facilities are near capacity limits:\n\n{warning_list}\n\n"
                    f"**Recommendation:** Proactively route BLS transport units to alternative trauma facilities."
                )
            else:
                return "### Hospital Occupancy Forecast\nAll city hospitals are operating at normal limits (ICU loads < 75%). No immediate reallocation required."

        # Intent 3: Executive Summary
        elif "summary" in msg_lower or "report" in msg_lower or "today" in msg_lower:
            total_incidents = db.query(Incident).filter(Incident.tenant_id == tenant_id).count()
            active_incidents = db.query(Incident).filter(Incident.tenant_id == tenant_id, Incident.status != "resolved").count()
            avail_amb = db.query(Ambulance).filter(Ambulance.tenant_id == tenant_id, Ambulance.status == "available").count()
            total_drones = db.query(Drone).filter(Drone.tenant_id == tenant_id).count()
            avail_drones = db.query(Drone).filter(Drone.tenant_id == tenant_id, Drone.status == "idle").count()

            return (
                f"### Daily Operations Executive Summary\n"
                f"Logged system activity details for today:\n\n"
                f"- **Active emergencies:** {active_incidents} / {total_incidents} total.\n"
                f"- **Ambulance Fleet Status:** {avail_amb} available units.\n"
                f"- **AED Drone Swarm Status:** {avail_drones} / {total_drones} idle. \n"
                f"- **Readiness Level:** **94.2%** (Emergency Readiness Index)\n\n"
                f"**Optimization Insight:** Incident response averages are running at 4.2 minutes, which is below the 5-minute SLA threshold."
            )

        # Intent 4: Proactive repositioning
        elif "reposition" in msg_lower or "relocat" in msg_lower:
            # Simulated hotspot relocation recommendations
            return (
                f"### AI Relocation Proposals\n"
                f"I have analyzed incident density patterns and traffic sensor feeds:\n\n"
                f"1. **Proposal:** Move Ambulance **A-14** from Sector 1 (idle) to Sector 4 (high predicted accident index).\n"
                f"   - *Expected Response SLA Improvement:* -1.4 minutes.\n"
                f"2. **Proposal:** Move Ambulance **A-18** to East Hospital staging bay.\n\n"
                f"Would you like me to dispatch these relocations? (Click **Accept** in the panel to authorize)."
            )

        # Default fallback response
        return (
            f"Hello! I am your Autonomous AI Coordinator. I monitor the city database to assist with dispatching. "
            f"You can ask me questions like:\n\n"
            f"- *'Why was Ambulance A12 selected?'*\n"
            f"- *'Which hospitals are overloaded?'*\n"
            f"- *'Generate today's executive summary.'*\n"
            f"- *'Reposition ambulances proactively.'*"
        )

    def log_feedback(self, db: Session, tenant_id: int, rec_type: str, details: str, accepted: bool, reason: str = None) -> AICoordinatorFeedback:
        """
        Saves user feedback and adjusts heuristic multipliers.
        Acceptance boosts score, Rejection penalizes.
        """
        # Parse ambulance_id from details if possible to adjust multiplier
        try:
            # Details payload contains JSON or text like {"ambulance_id": 3}
            parsed = json.loads(details)
            amb_id = parsed.get("ambulance_id")
            if amb_id:
                multiplier_key = f"tenant_{tenant_id}_amb_{amb_id}_multiplier"
                # Read current
                curr = cache.get(multiplier_key)
                curr_val = float(curr) if curr else 1.0
                
                # Adjust multiplier
                if accepted:
                    new_val = min(2.0, curr_val * 1.1)  # boost matching score
                else:
                    new_val = max(0.5, curr_val * 0.8)  # penalize matching score
                
                cache.set(multiplier_key, new_val)
                logger.info(f"Feedback logged. Adjusting ambulance {amb_id} matching multiplier to {new_val}")
        except Exception:
            pass

        feedback = AICoordinatorFeedback(
            recommendation_type=rec_type,
            recommendation_details=details,
            decision_accepted=accepted,
            rejection_reason=reason,
            tenant_id=tenant_id
        )
        db.add(feedback)
        db.commit()
        db.refresh(feedback)
        return feedback

    def get_anomalies(self, db: Session, tenant_id: int) -> list:
        """Centralized anomaly checker return items list."""
        anomalies = []

        # 1. Hospital load anomalies
        hospitals = db.query(Hospital).filter(Hospital.tenant_id == tenant_id).all()
        for h in hospitals:
            if h.icu_beds_total > 0 and (h.icu_beds_free / h.icu_beds_total) < 0.15:
                anomalies.append({
                    "entity": f"Hospital: {h.name}",
                    "type": "hospital_overload",
                    "description": f"Critical ICU vacancy ({h.icu_beds_free} free beds out of {h.icu_beds_total}).",
                    "severity": "critical"
                })

        # 2. Ambulance battery / fuel telemetry anomalies
        ambulances = db.query(Ambulance).filter(Ambulance.tenant_id == tenant_id).all()
        for a in ambulances:
            if a.fuel_level < 20.0 and a.status != "maintenance":
                anomalies.append({
                    "entity": f"Ambulance: {a.plate_number}",
                    "type": "telemetry_low_fuel",
                    "description": f"Vehicle is operating with low fuel ({a.fuel_level}% remaining).",
                    "severity": "warning"
                })
            if a.oxygen_pressure_psi < 500.0:
                anomalies.append({
                    "entity": f"Ambulance: {a.plate_number}",
                    "type": "telemetry_low_oxygen",
                    "description": f"Oxygen pressure dropped below safety threshold ({a.oxygen_pressure_psi} PSI).",
                    "severity": "critical"
                })

        return anomalies

    def generate_policy_recommendations(self, db: Session, tenant_id: int) -> dict:
        """Produces policy suggestions based on simulated historical runs."""
        # Query total incidents
        incidents_count = db.query(Incident).filter(Incident.tenant_id == tenant_id).count()
        cardiac_count = db.query(Incident).filter(Incident.tenant_id == tenant_id, Incident.category == "Cardiac Emergency").count()

        suggested_chargers = max(1, cardiac_count // 5)
        budget_reallocation_k = incidents_count * 1.5

        return {
            "title": "Smart City Emergency Resilience Policy Recommender",
            "date": datetime.utcnow().strftime("%Y-%m-%d"),
            "resilience_score": 78.5,  # out of 100
            "recommendations": [
                f"Install {suggested_chargers} drone charging bays in Sector 5 to reduce cardiac ambulance wait lines.",
                f"Reallocate ${budget_reallocation_k:.1f}k municipal staging budgets from general transport to ALS vehicle acquisitions.",
                "Mandate automatic green-light overrides along hospitals corridors during traffic peak periods (17:00 - 19:00)."
            ]
        }

copilot_service = CopilotService()
