import logging
from app.cache import cache
from app.config import settings

logger = logging.getLogger(__name__)

def is_rate_limited(ip_address: str) -> bool:
    """
    Checks if an IP address has exceeded the request threshold.
    Limits requests to settings.RATE_LIMIT_REQUESTS per settings.RATE_LIMIT_WINDOW_SECONDS.
    """
    key = f"rate_limit_{ip_address}"
    current_count = cache.increment(key, settings.RATE_LIMIT_WINDOW_SECONDS)
    
    if current_count > settings.RATE_LIMIT_REQUESTS:
        logger.warning(f"IP {ip_address} rate limit reached ({current_count}/{settings.RATE_LIMIT_REQUESTS} requests).")
        return True
        
    return False
