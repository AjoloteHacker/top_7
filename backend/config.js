import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const BASE_DIR = path.resolve(__dirname, "..");
export const BACKEND_DIR = path.join(BASE_DIR, "backend");
export const DATA_DIR = path.join(BACKEND_DIR, "data");
export const WEB_DIR = path.join(BASE_DIR, "web");
export const POBLA_SQL_PATH = path.join(BASE_DIR, "Scripts", "pobla", "poblar_tablas.sql");

export const PORT = Number(process.env.PORT || 3000);

export const SQL_LOCAL_JSON_PATH = path.join(DATA_DIR, "top7_sql_local.json");
export const MONGO_LOCAL_JSON_PATH = path.join(DATA_DIR, "reglas_torneo_mongo.json");

export const ORACLE_DSN = (process.env.TOP7_ORACLE_DSN || "").trim();
export const ORACLE_USER = (process.env.TOP7_ORACLE_USER || "").trim();
export const ORACLE_PASSWORD = (process.env.TOP7_ORACLE_PASSWORD || "").trim();
const rawWalletDir = (process.env.TOP7_ORACLE_WALLET_DIR || "").trim();
export const ORACLE_WALLET_DIR = rawWalletDir
  ? path.isAbsolute(rawWalletDir)
    ? rawWalletDir
    : path.resolve(BASE_DIR, rawWalletDir)
  : "";
export const ORACLE_WALLET_PASSWORD = (process.env.TOP7_ORACLE_WALLET_PASSWORD || "").trim();

export const MONGO_URI = (process.env.TOP7_MONGO_URI || "").trim();
export const MONGO_DB_NAME = (process.env.TOP7_MONGO_DB || "top7_db").trim();
export const MONGO_COLLECTION = (process.env.TOP7_MONGO_COLLECTION || "reglas_personalizadas").trim();
