import copy
import json
from typing import Any

from backend.config import MONGO_COLLECTION, MONGO_DB_NAME, MONGO_JSON_PATH, MONGO_URI

SEED_REGLAS_MONGO: list[dict[str, Any]] = [
    {
        "_id": "regla_casual_uno_01",
        "juego": "Uno",
        "categoria": "Juego de Cartas Familiar",
        "tipo_evento": "Partida Casual en Tienda",
        "autor_regla": "Comunidad Top 7",
        "jugadores": {"minimo": 2, "maximo": 10},
        "reglas_personalizadas": [
            "Los +2 y +4 se pueden acumular",
            "Las cartas del mismo número se pueden juntar y botar todas a la vez",
            "Cuando juegan 2 jugadores y uno tira cambio de sentido (reversa), funciona como salto de turno",
            "Regla del 7-0: Al jugar un 7 cambias tu mano con otro jugador",
        ],
        "penalizacion_no_decir_uno": "Robar 2 cartas",
        "activo": True,
    },
    {
        "_id": "Regla_desempate_1",
        "juego": "Desempate General Top 7",
        "tipo_evento": "Todos los Torneos",
        "Descripcion": "En caso de cualquier tipo de empate todos los jugadores que empataron deben jugar cachipun y el mejor de tres es el ganador",
        "activo": True,
    },
    {
        "_id": "regla_tcg_pokemon_01",
        "juego": "Pokémon TCG",
        "categoria": "TCG",
        "tipo_evento": "Torneo Competitivo",
        "formato": "Limitado",
        "jugadores": {"minimo": 2, "maximo": 2},
        "duracion_ronda_minutos": 50,
        "mejor_de": 3,
        "expansiones_permitidas": ["Dominio Delta"],
        "expansiones_prohibidas": ["Obsidian Flames"],
        "reglas_especiales": [
            "Mazo exacto de 60 cartas",
            "Máximo 4 copias por carta con el mismo nombre (excepto energías básicas)",
            "6 cartas de premio por partida",
        ],
        "activo": True,
    },
    {
        "_id": "regla_tcg_pokemon_02",
        "juego": "Pokémon TCG",
        "categoria": "TCG",
        "tipo_evento": "Torneo Competitivo",
        "formato": "Expandido",
        "jugadores": {"minimo": 2, "maximo": 2},
        "duracion_ronda_minutos": 50,
        "mejor_de": 3,
        "expansiones_permitidas": [
            "Dominio Delta",
            "Obsidian Flames",
            "Black & White en adelante",
        ],
        "cartas_baneadas": [
            "Archeops (Noble Victories)",
            "Chip-Chip Ice Axe",
            "Forest of Giant Plants",
        ],
        "reglas_especiales": [
            "Se permite el uso de cartas ACE SPEC (máximo 1 por mazo)",
            "Se permite el uso de Pokémon V, EX y GX",
        ],
        "activo": True,
    },
    {
        "_id": "regla_torneo_catan_01",
        "juego": "Catan",
        "categoria": "Estrategia / Eurogame",
        "tipo_evento": "Torneo Clasificatorio Top 7",
        "jugadores": {"minimo": 3, "maximo": 4},
        "puntos_victoria_para_ganar": 12,
        "tiempo_maximo_turno_segundos": 120,
        "configuracion_mapa": {
            "tipo_tablero": "Variable aleatorio",
            "ladron_amistoso": True,
            "descripcion_ladron": "El ladrón no puede moverse al terreno de un jugador con solo 2 puntos de victoria",
        },
        "reglas_comercio": {
            "comercio_maritimo": True,
            "prohibido_regalar_recursos": True,
        },
        "activo": True,
    },
]


class MongoBusinessError(Exception):
    def __init__(self, message: str, status_code: int = 400):
        super().__init__(message)
        self.message = message
        self.status_code = status_code


class MongoRulesStore:
    """
    Capa documental MongoDB dedicada exclusivamente a reglas de torneo (reglas_personalizadas).
    Usa PyMongo si TOP7_MONGO_URI está configurado y pymongo está instalado;
    de lo contrario persiste documentos compatibles con MongoDB en JSON local.
    """

    def __init__(self) -> None:
        self.engine = "mongo-json-store"
        self._collection = None

        if MONGO_URI:
            try:
                from pymongo import MongoClient

                client = MongoClient(MONGO_URI, serverSelectionTimeoutMS=2000)
                client.admin.command("ping")
                db = client[MONGO_DB_NAME]
                self._collection = db[MONGO_COLLECTION]
                if self._collection.count_documents({}) == 0:
                    self._collection.insert_many(copy.deepcopy(SEED_REGLAS_MONGO))
                self.engine = "mongodb"
            except Exception:
                self._collection = None

        if self._collection is None:
            MONGO_JSON_PATH.parent.mkdir(parents=True, exist_ok=True)
            if not MONGO_JSON_PATH.exists():
                self._save_local(copy.deepcopy(SEED_REGLAS_MONGO))

    def _load_local(self) -> list[dict[str, Any]]:
        if not MONGO_JSON_PATH.exists():
            return copy.deepcopy(SEED_REGLAS_MONGO)
        return json.loads(MONGO_JSON_PATH.read_text(encoding="utf-8"))

    def _save_local(self, docs: list[dict[str, Any]]) -> None:
        MONGO_JSON_PATH.write_text(
            json.dumps(docs, ensure_ascii=False, indent=2), encoding="utf-8"
        )

    def get_status(self) -> dict[str, Any]:
        docs = self.find_reglas()
        return {
            "motor": self.engine,
            "base_datos": MONGO_DB_NAME,
            "coleccion": MONGO_COLLECTION,
            "ambito": "Exclusivo para reglas de torneo y partida en tienda",
            "total_documentos": len(docs),
            "activas": sum(1 for d in docs if d.get("activo", True) is True),
        }

    # --- 2. READ (find) ---
    def find_reglas(
        self,
        juego: str | None = None,
        expansion_permitida: str | None = None,
        min_jugadores_max: int | None = None,
        solo_activas: bool | None = None,
    ) -> list[dict[str, Any]]:
        if self._collection is not None:
            query: dict[str, Any] = {}
            if juego:
                query["juego"] = {"$regex": juego, "$options": "i"}
            if expansion_permitida:
                query["expansiones_permitidas"] = expansion_permitida
            if min_jugadores_max is not None:
                query["jugadores.maximo"] = {"$gte": int(min_jugadores_max)}
            if solo_activas is not None:
                query["activo"] = solo_activas
            return list(self._collection.find(query))

        docs = self._load_local()
        filtered = []
        for doc in docs:
            if juego and juego.lower() not in str(doc.get("juego", "")).lower():
                continue
            if expansion_permitida:
                exps = doc.get("expansiones_permitidas") or []
                if not any(expansion_permitida.lower() == str(x).lower() for x in exps):
                    continue
            if min_jugadores_max is not None:
                jug = doc.get("jugadores") or {}
                max_j = jug.get("maximo")
                if max_j is None or int(max_j) < int(min_jugadores_max):
                    continue
            if solo_activas is not None and bool(doc.get("activo", True)) != solo_activas:
                continue
            filtered.append(doc)
        return filtered

    def find_one(self, rule_id: str) -> dict[str, Any]:
        if self._collection is not None:
            doc = self._collection.find_one({"_id": rule_id})
            if not doc:
                raise MongoBusinessError(f"Regla '{rule_id}' no encontrada.", status_code=404)
            return doc

        for doc in self._load_local():
            if str(doc.get("_id")) == str(rule_id):
                return doc
        raise MongoBusinessError(f"Regla '{rule_id}' no encontrada.", status_code=404)

    # --- 1. CREATE (insertOne / insertMany) ---
    def insert_one(self, payload: dict[str, Any]) -> dict[str, Any]:
        doc = copy.deepcopy(payload)
        if not doc.get("_id"):
            slug = str(doc.get("juego", "regla")).lower().replace(" ", "_")
            doc["_id"] = f"regla_{slug}_{len(self.find_reglas()) + 1}"
        if "activo" not in doc:
            doc["activo"] = True

        if self._collection is not None:
            if self._collection.find_one({"_id": doc["_id"]}):
                raise MongoBusinessError(f"Ya existe una regla con _id '{doc['_id']}'.", status_code=409)
            self._collection.insert_one(doc)
            return doc

        docs = self._load_local()
        if any(str(d.get("_id")) == str(doc["_id"]) for d in docs):
            raise MongoBusinessError(f"Ya existe una regla con _id '{doc['_id']}'.", status_code=409)
        docs.append(doc)
        self._save_local(docs)
        return doc

    def insert_many(self, items: list[dict[str, Any]]) -> dict[str, Any]:
        if not items:
            raise MongoBusinessError("Debe enviar al menos un documento para insertMany.")
        inserted = []
        for item in items:
            inserted.append(self.insert_one(item))
        return {"operacion": "insertMany", "insertados": len(inserted), "documentos": inserted}

    # --- 3. UPDATE ($set / $push) ---
    def update_one_set(self, rule_id: str, fields: dict[str, Any]) -> dict[str, Any]:
        updates = {k: v for k, v in fields.items() if k != "_id"}
        if not updates:
            raise MongoBusinessError("Debe especificar al menos un campo para $set.")

        if self._collection is not None:
            res = self._collection.update_one({"_id": rule_id}, {"$set": updates})
            if res.matched_count == 0:
                raise MongoBusinessError(f"Regla '{rule_id}' no encontrada.", status_code=404)
            return self.find_one(rule_id)

        docs = self._load_local()
        for doc in docs:
            if str(doc.get("_id")) == str(rule_id):
                doc.update(updates)
                self._save_local(docs)
                return doc
        raise MongoBusinessError(f"Regla '{rule_id}' no encontrada.", status_code=404)

    def update_one_push(self, rule_id: str, field: str, value: Any) -> dict[str, Any]:
        if not field or value is None or value == "":
            raise MongoBusinessError("Debe indicar 'campo' y 'valor' para $push.")

        if self._collection is not None:
            res = self._collection.update_one({"_id": rule_id}, {"$push": {field: value}})
            if res.matched_count == 0:
                raise MongoBusinessError(f"Regla '{rule_id}' no encontrada.", status_code=404)
            return self.find_one(rule_id)

        docs = self._load_local()
        for doc in docs:
            if str(doc.get("_id")) == str(rule_id):
                current = doc.get(field)
                if current is None:
                    doc[field] = [value]
                elif isinstance(current, list):
                    current.append(value)
                else:
                    raise MongoBusinessError(
                        f"El campo '{field}' existe y no es un arreglo.", status_code=400
                    )
                self._save_local(docs)
                return doc
        raise MongoBusinessError(f"Regla '{rule_id}' no encontrada.", status_code=404)

    # --- 4. DELETE (deleteOne / deleteMany) ---
    def delete_one(self, rule_id: str) -> dict[str, Any]:
        if self._collection is not None:
            res = self._collection.delete_one({"_id": rule_id})
            if res.deleted_count == 0:
                raise MongoBusinessError(f"Regla '{rule_id}' no encontrada.", status_code=404)
            return {"operacion": "deleteOne", "_id": rule_id, "eliminados": res.deleted_count}

        docs = self._load_local()
        remaining = [d for d in docs if str(d.get("_id")) != str(rule_id)]
        if len(remaining) == len(docs):
            raise MongoBusinessError(f"Regla '{rule_id}' no encontrada.", status_code=404)
        self._save_local(remaining)
        return {"operacion": "deleteOne", "_id": rule_id, "eliminados": 1}

    def delete_many_inactive(self) -> dict[str, Any]:
        """Equivalente a db.reglas_personalizadas.deleteMany({ 'activo': false })."""
        if self._collection is not None:
            res = self._collection.delete_many({"activo": False})
            return {"operacion": "deleteMany", "filtro": {"activo": False}, "eliminados": res.deleted_count}

        docs = self._load_local()
        remaining = [d for d in docs if d.get("activo", True) is not False]
        deleted = len(docs) - len(remaining)
        self._save_local(remaining)
        return {"operacion": "deleteMany", "filtro": {"activo": False}, "eliminados": deleted}

    def reset_seed(self) -> dict[str, Any]:
        if self._collection is not None:
            self._collection.delete_many({})
            self._collection.insert_many(copy.deepcopy(SEED_REGLAS_MONGO))
            return {"restaurado": True, "total": len(SEED_REGLAS_MONGO)}
        self._save_local(copy.deepcopy(SEED_REGLAS_MONGO))
        return {"restaurado": True, "total": len(SEED_REGLAS_MONGO)}
