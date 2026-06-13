import time
import logging
import threading
from typing import Optional, Any
from app.config import settings

logger = logging.getLogger(__name__)

class MemoryCache:
    """Thread-safe in-memory cache fallback for Redis."""
    def __init__(self):
        self._store = {}
        self._lock = threading.Lock()

    def get(self, key: str) -> Optional[str]:
        with self._lock:
            if key not in self._store:
                return None
            val, expire = self._store[key]
            if expire and time.time() > expire:
                del self._store[key]
                return None
            return val

    def set(self, key: str, value: str, expire: Optional[int] = None):
        with self._lock:
            expire_at = time.time() + expire if expire else None
            self._store[key] = (value, expire_at)

    def delete(self, key: str):
        with self._lock:
            if key in self._store:
                del self._store[key]

    def increment(self, key: str, expire: Optional[int] = None) -> int:
        """Atomic increment simulator for rate limiting."""
        with self._lock:
            val = self.get(key)
            if val is None:
                new_val = 1
            else:
                try:
                    new_val = int(val) + 1
                except ValueError:
                    new_val = 1
            self.set(key, str(new_val), expire)
            return new_val


class CacheInterface:
    """Wrapper that resolves to Redis or MemoryCache fallback."""
    def __init__(self):
        self.client = None
        self.is_fallback = False
        
        redis_url = settings.REDIS_URL
        if redis_url:
            try:
                import redis
                self.client = redis.Redis.from_url(redis_url, socket_timeout=2, decode_responses=True)
                # Test connection
                self.client.ping()
                logger.info(f"Connected successfully to Redis server at {redis_url}")
            except Exception as e:
                logger.warning(f"Failed to connect to Redis ({e}). Falling back to In-Memory cache.")
                self.is_fallback = True
        else:
            self.is_fallback = True

        if self.is_fallback:
            self.client = MemoryCache()
            logger.info("Using In-Memory thread-safe cache store.")

    def get(self, key: str) -> Optional[str]:
        try:
            if self.is_fallback:
                return self.client.get(key)
            return self.client.get(key)
        except Exception:
            return None

    def set(self, key: str, value: Any, expire_seconds: Optional[int] = None):
        try:
            # Convert value to string for cache storage uniformity
            str_val = str(value)
            if self.is_fallback:
                self.client.set(key, str_val, expire_seconds)
            else:
                self.client.set(key, str_val, ex=expire_seconds)
        except Exception as e:
            logger.error(f"Cache write error: {e}")

    def delete(self, key: str):
        try:
            self.client.delete(key)
        except Exception as e:
            logger.error(f"Cache delete error: {e}")

    def increment(self, key: str, expire_seconds: Optional[int] = None) -> int:
        """Increments a key. Used for rate limiting."""
        try:
            if self.is_fallback:
                return self.client.increment(key, expire_seconds)
            
            # Redis native atomic increment
            pipe = self.client.pipeline()
            pipe.incr(key)
            if expire_seconds:
                pipe.expire(key, expire_seconds)
            res = pipe.execute()
            return res[0]
        except Exception as e:
            logger.error(f"Cache increment error: {e}. Falling back to 1.")
            return 1

cache = CacheInterface()
