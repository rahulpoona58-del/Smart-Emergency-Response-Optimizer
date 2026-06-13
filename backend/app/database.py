import json
import os
import logging
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, declarative_base
from sqlalchemy.pool import StaticPool
from typing import Generator, Any, Dict, List
from app.config import settings

logger = logging.getLogger(__name__)

# ==========================================
# SQL Database (Postgres / SQLite Fallback)
# ==========================================

database_url = settings.DATABASE_URL
is_sqlite = False

if not database_url:
    # Use SQLite fallback
    database_url = f"sqlite:///{settings.SQLITE_DB_PATH}"
    is_sqlite = True
    logger.info(f"PostgreSQL URL not set. Using SQLite database fallback at {settings.SQLITE_DB_PATH}")

# If SQLite, use static pool for single thread connection compatibility
connect_args = {"check_same_thread": False} if is_sqlite else {}
poolclass = StaticPool if is_sqlite else None

engine = create_engine(
    database_url,
    connect_args=connect_args,
    poolclass=poolclass
)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()

def get_db() -> Generator:
    """SQL database session dependency."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


# ==========================================
# NoSQL Database (MongoDB / JSON File Fallback)
# ==========================================

class LocalJSONDatabase:
    """Mock MongoDB using local JSON file storage for standalone runnability."""
    def __init__(self, file_path: str):
        self.file_path = file_path
        if not os.path.exists(file_path):
            with open(file_path, "w") as f:
                json.dump({}, f)
                
    def _read_data(self) -> Dict[str, List[Dict[str, Any]]]:
        try:
            with open(self.file_path, "r") as f:
                return json.load(f)
        except Exception:
            return {}

    def _write_data(self, data: Dict[str, List[Dict[str, Any]]]):
        try:
            with open(self.file_path, "w") as f:
                json.dump(data, f, indent=2)
        except Exception as e:
            logger.error(f"Error writing to Local JSON DB: {e}")

    class Collection:
        def __init__(self, db: 'LocalJSONDatabase', name: str):
            self.db = db
            self.name = name

        def insert_one(self, document: Dict[str, Any]) -> Dict[str, Any]:
            data = self.db._read_data()
            if self.name not in data:
                data[self.name] = []
            
            # Simulated ID
            if "_id" not in document:
                document["_id"] = str(len(data[self.name]) + 1)
                
            data[self.name].append(document)
            self.db._write_data(data)
            return document

        def find(self, query: Dict[str, Any] = None) -> List[Dict[str, Any]]:
            data = self.db._read_data()
            items = data.get(self.name, [])
            if not query:
                return items
            
            filtered = []
            for item in items:
                match = True
                for k, v in query.items():
                    if item.get(k) != v:
                        match = False
                        break
                if match:
                    filtered.append(item)
            return filtered

        def find_one(self, query: Dict[str, Any]) -> Optional[Dict[str, Any]]:
            items = self.find(query)
            return items[0] if items else None

    def get_collection(self, collection_name: str) -> Collection:
        return self.Collection(self, collection_name)

    def __getattr__(self, name: str) -> Collection:
        return self.get_collection(name)


class MongoInterface:
    """Wrapper that resolves to MongoDB or JSON Fallback."""
    def __init__(self):
        self.client = None
        self.db = None
        self.is_fallback = False
        
        mongodb_uri = settings.MONGODB_URI
        if mongodb_uri:
            try:
                from pymongo import MongoClient
                self.client = MongoClient(mongodb_uri, serverSelectionTimeoutMS=2000)
                # Test connection
                self.client.server_info()
                self.db = self.client[settings.MONGODB_DB_NAME]
                logger.info(f"Connected successfully to MongoDB server at {mongodb_uri}")
            except Exception as e:
                logger.warning(f"Failed to connect to MongoDB ({e}). Falling back to Local JSON DB.")
                self.is_fallback = True
        else:
            self.is_fallback = True
            
        if self.is_fallback:
            self.db = LocalJSONDatabase(settings.JSON_DB_PATH)
            logger.info(f"Using Local JSON File database for unstructured logs at {settings.JSON_DB_PATH}")

mongo_db = MongoInterface().db
