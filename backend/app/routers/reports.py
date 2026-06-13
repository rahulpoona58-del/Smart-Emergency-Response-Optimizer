import json
from fastapi import APIRouter, Depends, HTTPException, status, Query
from fastapi.responses import StreamingResponse, Response
from sqlalchemy.orm import Session
from typing import List, Dict, Any, Optional
from app.database import get_db
from app.schemas import CustomReportRequest
from app.models.user import User
from app.routers.auth import get_current_user
from app.services.report_service import report_service
from app.services.billing_service import billing_service

router = APIRouter(tags=["BI Reports & SaaS Subscriptions"])

# ==========================================
# BI PDF & CSV Downloads
# ==========================================
@router.get("/reports/pdf")
def get_pdf_report(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Downloads premium PDF operations summary."""
    try:
        pdf_bytes = report_service.generate_pdf_report(db, current_user.tenant_id)
        return Response(
            content=pdf_bytes,
            media_type="application/pdf",
            headers={"Content-Disposition": "attachment; filename=sero_operations_report.pdf"}
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"PDF generation failed: {str(e)}")


@router.get("/reports/excel")
def get_excel_report(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Downloads Excel table operations log."""
    try:
        excel_bytes = report_service.generate_excel_report(db, current_user.tenant_id)
        return Response(
            content=excel_bytes,
            media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            headers={"Content-Disposition": "attachment; filename=sero_incident_logs.xlsx"}
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Excel generation failed: {str(e)}")


@router.get("/reports/csv")
def get_csv_report(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Downloads CSV operations log."""
    csv_str = report_service.generate_csv_report(db, current_user.tenant_id)
    return Response(
        content=csv_str,
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=sero_incident_logs.csv"}
    )


@router.post("/reports/custom")
def get_custom_report(req: CustomReportRequest, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """
    Custom report compiler.
    Returns custom-scoped aggregations based on selected dimensions and metrics.
    """
    import random
    # Simulated compiled aggregations based on coordinates/incident types
    rows = []
    categories = ["Road Accident", "Cardiac Emergency", "Fire", "Natural Disaster", "Crime Incident", "Medical Emergency"]
    
    for idx, cat in enumerate(categories):
        row = {}
        if "category" in req.dimensions:
            row["category"] = cat
        if "city" in req.dimensions:
            row["city"] = "London Hub" if idx % 2 == 0 else "Paris Station"
            
        if "avg_response_time" in req.metrics:
            row["avg_response_time"] = round(3.8 + random.uniform(0.5, 3.0), 2)
        if "incident_count" in req.metrics:
            row["incident_count"] = random.randint(10, 150)
        if "ambulance_utilization" in req.metrics:
            row["ambulance_utilization"] = f"{random.randint(45, 88)}%"
            
        rows.append(row)
        
    return {"dimensions": req.dimensions, "metrics": req.metrics, "data": rows}


@router.get("/reports/compliance")
def get_compliance_scores(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Fetches GDPR, HIPAA, and ISO 27001 readiness percentages."""
    return report_service.get_compliance_scores(db, current_user.tenant_id)


# ==========================================
# Multi-tenant SaaS Billing & API Keys
# ==========================================
@router.post("/billing/upgrade")
def create_checkout(tier: str, current_user: User = Depends(get_current_user)):
    """Creates mock Stripe checkout redirect url."""
    if tier.lower() not in ["premium", "enterprise"]:
        raise HTTPException(status_code=400, detail="Invalid target subscription tier.")
    return billing_service.create_mock_stripe_checkout(current_user.tenant_id, tier)


@router.post("/billing/confirm")
def confirm_checkout(session_id: str, db: Session = Depends(get_db)):
    """Confirms checkout payment, upgrading organization limits."""
    res = billing_service.confirm_stripe_payment(db, session_id)
    if not res["success"]:
        raise HTTPException(status_code=400, detail=res["message"])
    return res


@router.get("/billing/invoices")
def get_invoices(current_user: User = Depends(get_current_user)):
    """Lists billing invoice records."""
    return billing_service.generate_invoices(current_user.tenant_id)


@router.post("/billing/keys")
def generate_developer_key(current_user: User = Depends(get_current_user)):
    """Generates developer JWT-signed API key."""
    if current_user.role not in ["orgadmin", "superadmin"]:
        raise HTTPException(status_code=403, detail="Only organization administrators can generate API keys.")
    key = billing_service.generate_api_key(current_user.tenant_id)
    return {"api_key": key, "message": "Key created. Store it securely. Do not share."}
