import uuid
import logging
from datetime import datetime
from typing import Dict, Any, List
from sqlalchemy.orm import Session
from app.models.tenant import Tenant
from app.cache import cache

logger = logging.getLogger(__name__)

# Quotas per subscription tier
SUBSCRIPTION_TIERS = {
    "basic": {
        "name": "Basic Responder Tier",
        "max_ambulances": 5,
        "max_drones": 2,
        "max_monthly_incidents": 500,
        "price_usd": 199.0
    },
    "premium": {
        "name": "Premium City Fleet",
        "max_ambulances": 50,
        "max_drones": 20,
        "max_monthly_incidents": 5000,
        "price_usd": 899.0
    },
    "enterprise": {
        "name": "Enterprise Smart Grid OS",
        "max_ambulances": 1000,
        "max_drones": 500,
        "max_monthly_incidents": 1000000,
        "price_usd": 2499.0
    }
}

class BillingService:
    def get_tier_info(self, tier: str) -> Dict[str, Any]:
        return SUBSCRIPTION_TIERS.get(tier.lower(), SUBSCRIPTION_TIERS["basic"])

    def create_mock_stripe_checkout(self, tenant_id: int, target_tier: str) -> Dict[str, Any]:
        """Simulates Stripe Checkout Session redirects."""
        session_id = f"cs_test_{uuid.uuid4().hex}"
        logger.info(f"Created mock Stripe checkout session {session_id} for tenant {tenant_id} -> tier {target_tier}")
        
        # Save pending upgrade intent in cache
        cache.set(f"pending_upgrade_{session_id}", f"{tenant_id}:{target_tier}", expire_seconds=600)
        
        return {
            "session_id": session_id,
            "checkout_url": f"/billing?session_id={session_id}&status=success",
            "target_tier": target_tier,
            "price_usd": self.get_tier_info(target_tier)["price_usd"]
        }

    def confirm_stripe_payment(self, db: Session, session_id: str) -> Dict[str, Any]:
        """Verifies session in cache and upgrades organization subscription."""
        upgrade_data = cache.get(f"pending_upgrade_{session_id}")
        if not upgrade_data:
            return {"success": False, "message": "Checkout session expired or invalid."}

        tenant_id_str, tier = upgrade_data.split(":")
        tenant_id = int(tenant_id_str)
        
        tenant = db.query(Tenant).filter(Tenant.id == tenant_id).first()
        if not tenant:
            return {"success": False, "message": "Tenant organization not found."}

        # Upgrade
        old_tier = tenant.subscription_tier
        tenant.subscription_tier = tier.lower()
        db.add(tenant)
        db.commit()
        db.refresh(tenant)

        # Clear cache session
        cache.delete(f"pending_upgrade_{session_id}")
        
        # Insert audit log to NoSQL JSON DB
        from app.database import mongo_db
        mongo_db.audit_logs.insert_one({
            "action": "subscription_upgraded",
            "old_tier": old_tier,
            "new_tier": tier.lower(),
            "timestamp": datetime.utcnow().isoformat(),
            "tenant_id": tenant_id
        })

        return {
            "success": True, 
            "message": f"Organization upgraded from {old_tier} to {tier.lower()}.",
            "subscription_tier": tenant.subscription_tier
        }

    def generate_invoices(self, tenant_id: int) -> List[Dict[str, Any]]:
        """Generates mock billing receipts history."""
        # Simulated invoices for the past 2 months
        return [
            {
                "invoice_no": "INV-2026-06",
                "date": "2026-06-01",
                "amount": "$899.00",
                "status": "paid",
                "pdf_url": "#"
            },
            {
                "invoice_no": "INV-2026-05",
                "date": "2026-05-01",
                "amount": "$899.00",
                "status": "paid",
                "pdf_url": "#"
            }
        ]

    # ==========================================
    # Developer API Key Manager
    # ==========================================
    def generate_api_key(self, tenant_id: int) -> str:
        """Creates a secure API key prefix for integrations."""
        import secrets
        key_secret = secrets.token_hex(24)
        api_key = f"sero_live_{key_secret}"
        
        # Store in cache linking key back to tenant_id (fast routing intercept)
        cache.set(f"api_key_{api_key}", str(tenant_id))
        return api_key

    def validate_api_key(self, api_key: str) -> Optional[int]:
        """Returns tenant_id if valid, else None."""
        val = cache.get(f"api_key_{api_key}")
        return int(val) if val else None

billing_service = BillingService()
