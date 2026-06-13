from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List, Optional, Dict, Any
from app.database import get_db
from app.schemas import DispatchAssignRequest, QRVerifyRequest
from app.models.user import User
from app.models.ambulance import Ambulance
from app.models.hospital import Hospital
from app.models.drone import Drone
from app.routers.auth import get_current_user
from app.services.dispatch_service import dispatch_service
from app.repositories.ambulance_repo import ambulance_repo
from app.repositories.hospital_repo import hospital_repo

router = APIRouter(prefix="/dispatch", tags=["AI Dispatch & Navigation"])

ws_manager = None

def set_ws_manager(manager):
    global ws_manager
    ws_manager = manager


@router.get("/ambulances", response_model=List[Dict[str, Any]])
def get_ambulances(
    city_id: Optional[int] = None, 
    current_user: User = Depends(get_current_user), 
    db: Session = Depends(get_db)
):
    """Lists fleet vehicles in the scope."""
    if city_id:
        ambulances = ambulance_repo.get_by_city(db, current_user.tenant_id, city_id)
    else:
        ambulances = db.query(Ambulance).filter(Ambulance.tenant_id == current_user.tenant_id).all()
        
    return [
        {
            "id": a.id,
            "plate_number": a.plate_number,
            "vehicle_type": a.vehicle_type,
            "status": a.status,
            "latitude": a.latitude,
            "longitude": a.longitude,
            "crew_skill_level": a.crew_skill_level,
            "telemetry": {
                "battery": a.battery_level,
                "fuel": a.fuel_level,
                "oxygen_pressure": a.oxygen_pressure_psi,
                "engine_temp": a.engine_temperature,
                "speed": a.speed_kmh,
                "last_update": a.last_telemetry_update.isoformat()
            }
        } for a in ambulances
    ]


@router.post("/recommend")
def recommend_dispatch(
    incident_id: int, 
    algorithm: str = "A*", 
    current_user: User = Depends(get_current_user), 
    db: Session = Depends(get_db)
):
    """Returns AI recommended vehicle, estimated arrival time and route coordinates."""
    # Ensure incident belongs to tenant
    from app.models.incident import Incident
    incident = db.query(Incident).filter(Incident.id == incident_id, Incident.tenant_id == current_user.tenant_id).first()
    if not incident:
        raise HTTPException(status_code=404, detail="Incident not found in your organization.")
        
    try:
        res = dispatch_service.recommend_dispatch(db, incident_id, algorithm)
        return res
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.post("/assign")
async def assign_incident(
    req: DispatchAssignRequest, 
    current_user: User = Depends(get_current_user), 
    db: Session = Depends(get_db)
):
    """Confirms resource dispatch and updates states."""
    try:
        assignment = dispatch_service.create_assignment(
            db, 
            incident_id=req.incident_id,
            ambulance_id=req.ambulance_id,
            drone_id=req.drone_id,
            path=req.travel_path,
            eta=req.eta_minutes,
            explanation=req.reason
        )
        
        # Broadcast via WebSockets
        if ws_manager:
            await ws_manager.broadcast_to_tenant(current_user.tenant_id, {
                "type": "vehicle_dispatched",
                "incident_id": req.incident_id,
                "ambulance_id": req.ambulance_id,
                "drone_id": req.drone_id,
                "eta_minutes": req.eta_minutes,
                "path": req.travel_path
            })
            
        return {
            "success": True, 
            "assignment_id": assignment.id, 
            "message": "Dispatch assignment successful."
        }
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.post("/qr-verify")
async def verify_qr(
    req: QRVerifyRequest, 
    current_user: User = Depends(get_current_user), 
    db: Session = Depends(get_db)
):
    """Verifies QR patient handoff code on hospital arrival."""
    res = dispatch_service.verify_qr_handoff(db, req.assignment_id, req.scanned_hash)
    if not res["verified"]:
        raise HTTPException(status_code=400, detail=res["message"])

    # Broadcast update
    if ws_manager:
        await ws_manager.broadcast_to_tenant(current_user.tenant_id, {
            "type": "patient_transferred",
            "assignment_id": req.assignment_id,
            "hospital_name": res["hospital_name"]
        })

    return res
