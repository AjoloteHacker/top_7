import fs from "node:fs";
import path from "node:path";
import { MongoClient } from "mongodb";
import {
  DATA_DIR,
  MONGO_COLLECTION,
  MONGO_DB_NAME,
  MONGO_LOCAL_JSON_PATH,
  MONGO_URI,
} from "./config.js";

export const SEED_REGLAS_MONGO = [
  {
    _id: "regla_casual_uno_01",
    juego: "Uno",
    categoria: "Juego de Cartas Familiar",
    tipo_evento: "Partida Casual en Tienda",
    autor_regla: "Comunidad Top 7",
    jugadores: { minimo: 2, maximo: 10 },
    reglas_personalizadas: [
      "Los +2 y +4 se pueden acumular",
      "Las cartas del mismo número se pueden juntar y botar todas a la vez",
      "Cuando juegan 2 jugadores y uno tira cambio de sentido (reversa), funciona como salto de turno",
      "Regla del 7-0: Al jugar un 7 cambias tu mano con otro jugador",
    ],
    penalizacion_no_decir_uno: "Robar 2 cartas",
    activo: true,
  },
  {
    _id: "Regla_desempate_1",
    juego: "Desempate General Top 7",
    tipo_evento: "Todos los Torneos",
    Descripcion:
      "En caso de cualquier tipo de empate, todos los jugadores que empataron deben jugar cachipún y el mejor de tres es el ganador.",
    activo: true,
  },
  {
    _id: "regla_tcg_pokemon_01",
    juego: "Pokémon TCG",
    categoria: "TCG",
    tipo_evento: "Torneo Competitivo",
    formato: "Limitado",
    jugadores: { minimo: 2, maximo: 2 },
    duracion_ronda_minutos: 50,
    mejor_de: 3,
    expansiones_permitidas: ["Dominio Delta"],
    expansiones_prohibidas: ["Obsidian Flames"],
    reglas_especiales: [
      "Mazo exacto de 60 cartas",
      "Máximo 4 copias por carta con el mismo nombre (excepto energías básicas)",
      "6 cartas de premio por partida",
    ],
    activo: true,
  },
  {
    _id: "regla_tcg_pokemon_02",
    juego: "Pokémon TCG",
    categoria: "TCG",
    tipo_evento: "Torneo Competitivo",
    formato: "Expandido",
    jugadores: { minimo: 2, maximo: 2 },
    duracion_ronda_minutos: 50,
    mejor_de: 3,
    expansiones_permitidas: [
      "Dominio Delta",
      "Obsidian Flames",
      "Black & White en adelante",
    ],
    cartas_baneadas: [
      "Archeops (Noble Victories)",
      "Chip-Chip Ice Axe",
      "Forest of Giant Plants",
    ],
    reglas_especiales: [
      "Se permite el uso de cartas ACE SPEC (máximo 1 por mazo)",
      "Se permite el uso de Pokémon V, EX y GX",
    ],
    activo: true,
  },
  {
    _id: "regla_torneo_catan_01",
    juego: "Catan",
    categoria: "Estrategia / Eurogame",
    tipo_evento: "Torneo Clasificatorio Top 7",
    jugadores: { minimo: 3, maximo: 4 },
    puntos_victoria_para_ganar: 12,
    tiempo_maximo_turno_segundos: 120,
    configuracion_mapa: {
      tipo_tablero: "Variable aleatorio",
      ladron_amistoso: true,
      descripcion_ladron:
        "El ladrón no puede moverse al terreno de un jugador con solo 2 puntos de victoria",
    },
    reglas_comercio: {
      comercio_maritimo: true,
      prohibido_regalar_recursos: true,
    },
    activo: true,
  },
];

export class MongoBusinessError extends Error {
  constructor(message, statusCode = 400) {
    super(message);
    this.name = "MongoBusinessError";
    this.statusCode = statusCode;
  }
}

function clone(val) {
  return JSON.parse(JSON.stringify(val));
}

export class MongoRulesStore {
  constructor() {
    this.engine = "mongo-json-store";
    this.mongoError = null;
    this._client = null;
    this._collection = null;
    this._docs = [];
  }

  async init() {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    this._ensureLocalDocs();

    if (MONGO_URI) {
      try {
        this._client = new MongoClient(MONGO_URI, { serverSelectionTimeoutMS: 2500 });
        await this._client.connect();
        await this._client.db(MONGO_DB_NAME).command({ ping: 1 });
        this._collection = this._client.db(MONGO_DB_NAME).collection(MONGO_COLLECTION);
        const count = await this._collection.countDocuments();
        if (count === 0) {
          await this._collection.insertMany(clone(SEED_REGLAS_MONGO));
        }
        this.engine = "mongodb";
        this.mongoError = null;
      } catch (err) {
        this.mongoError = err.message;
        this.engine = "mongo-json-store";
        this._collection = null;
        console.warn(`[MongoDB] No se pudo conectar (${err.message}). Usando respaldo JSON local.`);
      }
    }
  }

  _ensureLocalDocs() {
    if (fs.existsSync(MONGO_LOCAL_JSON_PATH)) {
      this._docs = JSON.parse(fs.readFileSync(MONGO_LOCAL_JSON_PATH, "utf-8"));
      return;
    }
    this._docs = clone(SEED_REGLAS_MONGO);
    this._saveLocalDocs();
  }

  _saveLocalDocs() {
    fs.mkdirSync(path.dirname(MONGO_LOCAL_JSON_PATH), { recursive: true });
    fs.writeFileSync(MONGO_LOCAL_JSON_PATH, JSON.stringify(this._docs, null, 2), "utf-8");
  }

  getStatus() {
    return {
      motor: this.engine,
      mongo_configurado: Boolean(MONGO_URI),
      mongo_error: this.mongoError,
      db: MONGO_DB_NAME,
      coleccion: MONGO_COLLECTION,
      respaldo_local: path.basename(MONGO_LOCAL_JSON_PATH),
    };
  }

  async findReglas({ juego = null, expansionPermitida = null, minJugadoresMax = null, soloActivas = null } = {}) {
    if (this._collection) {
      const filter = {};
      if (juego && juego.trim()) {
        const escaped = juego.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        filter.juego = { $regex: escaped, $options: "i" };
      }
      if (expansionPermitida && expansionPermitida.trim()) {
        filter.expansiones_permitidas = expansionPermitida.trim();
      }
      if (minJugadoresMax !== null && !Number.isNaN(minJugadoresMax)) {
        filter["jugadores.maximo"] = { $gte: minJugadoresMax };
      }
      if (soloActivas === true) filter.activo = true;
      if (soloActivas === false) filter.activo = false;

      return this._collection.find(filter).toArray();
    }

    return this._docs.filter((doc) => {
      if (juego && juego.trim()) {
        if (!String(doc.juego || "").toLowerCase().includes(juego.trim().toLowerCase())) {
          return false;
        }
      }
      if (expansionPermitida && expansionPermitida.trim()) {
        const exp = Array.isArray(doc.expansiones_permitidas) ? doc.expansiones_permitidas : [];
        if (!exp.includes(expansionPermitida.trim())) return false;
      }
      if (minJugadoresMax !== null && !Number.isNaN(minJugadoresMax)) {
        const maxJug = Number(doc.jugadores?.maximo || 0);
        if (maxJug < minJugadoresMax) return false;
      }
      if (soloActivas === true && doc.activo !== true) return false;
      if (soloActivas === false && doc.activo !== false) return false;
      return true;
    });
  }

  async findOne(ruleId) {
    if (this._collection) {
      const doc = await this._collection.findOne({ _id: ruleId });
      if (!doc) throw new MongoBusinessError(`Regla '${ruleId}' no encontrada.`, 404);
      return doc;
    }
    const doc = this._docs.find((d) => d._id === ruleId);
    if (!doc) throw new MongoBusinessError(`Regla '${ruleId}' no encontrada.`, 404);
    return doc;
  }

  async insertOne(doc) {
    const newDoc = clone(doc);
    if (!newDoc.juego && !newDoc.Descripcion) {
      throw new MongoBusinessError("Debe indicar al menos 'juego' o 'Descripcion'.");
    }
    newDoc._id = String(newDoc._id || `regla_${Date.now()}`).trim();
    if (typeof newDoc.activo === "undefined") newDoc.activo = true;

    if (this._collection) {
      try {
        await this._collection.insertOne(newDoc);
        return newDoc;
      } catch (err) {
        if (err.code === 11000) {
          throw new MongoBusinessError(`Ya existe una regla con _id '${newDoc._id}'.`, 409);
        }
        throw new MongoBusinessError(err.message, 400);
      }
    }

    if (this._docs.some((d) => d._id === newDoc._id)) {
      throw new MongoBusinessError(`Ya existe una regla con _id '${newDoc._id}'.`, 409);
    }
    this._docs.unshift(newDoc);
    this._saveLocalDocs();
    return newDoc;
  }

  async insertMany(docs) {
    if (!Array.isArray(docs) || docs.length === 0) {
      throw new MongoBusinessError("Debe enviar una lista no vacía en 'documentos'.");
    }
    const inserted = [];
    for (const d of docs) {
      inserted.push(await this.insertOne(d));
    }
    return { insertados: inserted.length, documentos: inserted };
  }

  async updateOneSet(ruleId, updates) {
    const cleanUpdates = clone(updates);
    delete cleanUpdates._id;
    if (Object.keys(cleanUpdates).length === 0) {
      throw new MongoBusinessError("Debe indicar al menos un atributo para modificar con $set.");
    }

    if (this._collection) {
      const res = await this._collection.findOneAndUpdate(
        { _id: ruleId },
        { $set: cleanUpdates },
        { returnDocument: "after" }
      );
      if (!res) throw new MongoBusinessError(`Regla '${ruleId}' no encontrada.`, 404);
      return res;
    }

    const doc = this._docs.find((d) => d._id === ruleId);
    if (!doc) throw new MongoBusinessError(`Regla '${ruleId}' no encontrada.`, 404);
    Object.assign(doc, cleanUpdates);
    this._saveLocalDocs();
    return doc;
  }

  async updateOnePush(ruleId, campo, valor) {
    if (!valor || !String(valor).trim()) {
      throw new MongoBusinessError("Debe indicar un valor no vacío para $push.");
    }
    const val = String(valor).trim();

    if (this._collection) {
      const res = await this._collection.findOneAndUpdate(
        { _id: ruleId },
        { $push: { [campo]: val } },
        { returnDocument: "after" }
      );
      if (!res) throw new MongoBusinessError(`Regla '${ruleId}' no encontrada.`, 404);
      return res;
    }

    const doc = this._docs.find((d) => d._id === ruleId);
    if (!doc) throw new MongoBusinessError(`Regla '${ruleId}' no encontrada.`, 404);
    if (!Array.isArray(doc[campo])) doc[campo] = [];
    doc[campo].push(val);
    this._saveLocalDocs();
    return doc;
  }

  async deleteOne(ruleId) {
    if (this._collection) {
      const res = await this._collection.deleteOne({ _id: ruleId });
      if (!res.deletedCount) throw new MongoBusinessError(`Regla '${ruleId}' no encontrada.`, 404);
      return { eliminado: true, _id: ruleId };
    }

    const idx = this._docs.findIndex((d) => d._id === ruleId);
    if (idx === -1) throw new MongoBusinessError(`Regla '${ruleId}' no encontrada.`, 404);
    this._docs.splice(idx, 1);
    this._saveLocalDocs();
    return { eliminado: true, _id: ruleId };
  }

  async deleteManyInactive() {
    if (this._collection) {
      const res = await this._collection.deleteMany({ activo: false });
      return { eliminados: res.deletedCount };
    }
    const before = this._docs.length;
    this._docs = this._docs.filter((d) => d.activo !== false);
    this._saveLocalDocs();
    return { eliminados: before - this._docs.length };
  }

  async resetSeed() {
    const fresh = clone(SEED_REGLAS_MONGO);
    if (this._collection) {
      await this._collection.deleteMany({});
      await this._collection.insertMany(fresh);
      return { restaurados: fresh.length };
    }
    this._docs = fresh;
    this._saveLocalDocs();
    return { restaurados: fresh.length };
  }
}
