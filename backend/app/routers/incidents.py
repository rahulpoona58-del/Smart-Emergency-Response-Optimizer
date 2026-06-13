from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List, Optional
from app.database import get_db
from app.schemas import IncidentCreate, IncidentUpdate, IncidentResponse
from app.models.user import User
from app.models.incident import Incident
from app.routers.auth import get_current_user
from app.repositories.incident_repo import incident_repo

router = APIRouter(prefix="/incidents", tags=["Incidents & Emergencies"])

# WebSocket Manager Reference (defined in main uvicorn runtime)
ws_manager = None

def set_ws_manager(manager):
    global ws_manager
    ws_manager = manager


@router.get("", response_model=List[IncidentResponse])
def get_incidents(
    city_id: Optional[int] = None, 
    current_user: User = Depends(get_current_user), 
    db: Session = Depends(get_db)
):
    """Fetches all active emergencies scoped to tenant organization."""
    if city_id:
        return incident_repo.get_active_by_city(db, current_user.tenant_id, city_id)
    return incident_repo.get_active_by_tenant(db, current_user.tenant_id)


@router.post("", response_model=IncidentResponse, status_code=status.HTTP_201_CREATED)
async def create_incident(
    incident_in: IncidentCreate, 
    current_user: User = Depends(get_current_user), 
    db: Session = Depends(get_db)
):
    """
    Creates a new emergency incident.
    Broadcasts state immediately to command dashboard map via WebSockets.
    """
    incident_data = incident_in.dict()
    # Scoping
    incident_data["tenant_id"] = current_user.tenant_id
    
    incident = incident_repo.create(db, incident_data)

    # Real-Time WebSocket broadcast
    if ws_manager:
        await ws_manager.broadcast_to_tenant(current_user.tenant_id, {
            "type": "new_incident",
            "incident": {
                "id": incident.id,
                "category": incident.category,
                "severity": incident.severity,
                "status": incident.status,
                "latitude": incident.latitude,
                "longitude": incident.longitude,
                "description": incident.description,
                "city_id": incident.city_id
            }
        })

    return incident


@router.put("/{id}", response_model=IncidentResponse)
async def update_incident(
    id: int, 
    incident_in: IncidentUpdate, 
    current_user: User = Depends(get_current_user), 
    db: Session = Depends(get_db)
):
    """Updates status or severity of an incident."""
    incident = db.query(Incident).filter(Incident.id == id, Incident.tenant_id == current_user.tenant_id).first()
    if not incident:
        raise HTTPException(status_code=404, detail="Incident not found in your organization.")
        
    updated = incident_repo.update(db, incident, incident_in.dict(exclude_unset=True))

    # Broadcast update
    if ws_manager:
        await ws_manager.broadcast_to_tenant(current_user.tenant_id, {
            "type": "incident_updated",
            "incident_id": id,
            "status": updated.status,
            "severity": updated.severity
        })

    return updated


@router.delete("/{id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_incident(
    id: int, 
    current_user: User = Depends(get_current_user), 
    db: Session = Depends(get_db)
):
    incident = db.query(Incident).filter(Incident.id == id, Incident.tenant_id == current_user.tenant_id).first()
    if not incident:
        raise HTTPException(status_code=404, detail="Incident not found.")
    incident_repo.remove(db, id)
    return None
