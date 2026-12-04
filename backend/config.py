import os
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
BACKEND_DIR = BASE_DIR / "backend"
DATA_DIR = BACKEND_DIR / "data"
WEB_DIR = BASE_DIR / "web"

SQLITE_PATH = Path(os.getenv("TOP7_SQLITE_PATH", DATA_DIR / "top7_sql.db"))
MONGO_JSON_PATH = Path(os.getenv("TOP7_MONGO_JSON_PATH", DATA_DIR / "reglas_torneo_mongo.json"))

# Configuración opcional para motores externos reales
ORACLE_DSN = os.getenv("TOP7_ORACLE_DSN", "")
ORACLE_USER = os.getenv("TOP7_ORACLE_USER", "")
ORACLE_PASSWORD = os.getenv("TOP7_ORACLE_PASSWORD", "")

MONGO_URI = os.getenv("TOP7_MONGO_URI", "")
MONGO_DB_NAME = os.getenv("TOP7_MONGO_DB", "top7_db")
MONGO_COLLECTION = os.getenv("TOP7_MONGO_COLLECTION", "reglas_personalizadas")
