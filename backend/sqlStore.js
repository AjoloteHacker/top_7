import fs from "node:fs";
import path from "node:path";
import oracledb from "oracledb";
import {
  DATA_DIR,
  ORACLE_DSN,
  ORACLE_PASSWORD,
  ORACLE_USER,
  ORACLE_WALLET_DIR,
  ORACLE_WALLET_PASSWORD,
  POBLA_SQL_PATH,
  SQL_LOCAL_JSON_PATH,
} from "./config.js";

oracledb.outFormat = oracledb.OUT_FORMAT_OBJECT;

const MONTH_LABELS = [
  "Ene", "Feb", "Mar", "Abr", "May", "Jun",
  "Jul", "Ago", "Sep", "Oct", "Nov", "Dic",
];

export class SqlBusinessError extends Error {
  constructor(message, statusCode = 400) {
    super(message);
    this.name = "SqlBusinessError";
    this.statusCode = statusCode;
  }
}

function formatEventDate(isoTs) {
  const datePart = String(isoTs || "").slice(0, 10);
  if (!datePart.includes("-")) return datePart;
  const [year, month, day] = datePart.split("-");
  const label = MONTH_LABELS[Number(month) - 1] || month;
  return `${Number(day)} ${label} ${year}`;
}

function splitSqlValues(valuesStr) {
  const tokens = [];
  let current = "";
  let inString = false;

  for (let i = 0; i < valuesStr.length; i += 1) {
    const ch = valuesStr[i];
    if (ch === "'") {
      current += ch;
      if (inString && valuesStr[i + 1] === "'") {
        current += "'";
        i += 1;
      } else {
        inString = !inString;
      }
      continue;
    }
    if (ch === "," && !inString) {
      tokens.push(parseSqlToken(current));
      current = "";
      continue;
    }
    current += ch;
  }
  if (current.trim() !== "") {
    tokens.push(parseSqlToken(current));
  }
  return tokens;
}

function unquoteSqlString(raw) {
  return raw.slice(1, -1).replace(/''/g, "'");
}

function parseSqlToken(raw) {
  const trimmed = raw.trim();
  if (/^NULL$/i.test(trimmed)) return null;
  if (/^TIMESTAMP\s+'[^']*'$/i.test(trimmed)) {
    return trimmed.replace(/^TIMESTAMP\s+'([^']*)'$/i, "$1");
  }
  if (/^DATE\s+'[^']*'$/i.test(trimmed)) {
    return trimmed.replace(/^DATE\s+'([^']*)'$/i, "$1");
  }
  if (trimmed.startsWith("'") && trimmed.endsWith("'") && trimmed.length >= 2) {
    return unquoteSqlString(trimmed);
  }
  if (/^-?\d+(\.\d+)?$/.test(trimmed)) {
    return Number(trimmed);
  }
  return trimmed;
}

function stripSqlTemporalPrefix(val) {
  if (typeof val !== "string") return val;
  return val.replace(/^(?:TIMESTAMP|DATE)\s+/i, "").trim();
}

function normalizeLocalDbTemporals(db) {
  let changed = false;
  if (!Array.isArray(db.AUDITORIA_VENTAS)) {
    db.AUDITORIA_VENTAS = [];
    changed = true;
  }
  (db.N_N_VENTA_PRODUCTO || []).forEach((row) => {
    if (row && row.cantidad == null) {
      row.cantidad = 1;
      changed = true;
    }
  });
  const cleanField = (row, key) => {
    if (row && typeof row[key] === "string" && /^(?:TIMESTAMP|DATE)\s+/i.test(row[key])) {
      row[key] = stripSqlTemporalPrefix(row[key]);
      changed = true;
    }
  };
  (db.SUCURSAL || []).forEach((r) => {
    cleanField(r, "hora_apertura");
    cleanField(r, "hora_cierre");
  });
  (db.TIPO_EVENTO || []).forEach((r) => {
    cleanField(r, "inicio_evento");
    cleanField(r, "final_evento");
  });
  (db.INSCRIPCION || []).forEach((r) => cleanField(r, "fecha_inscripcion"));
  (db.VENTA || []).forEach((r) => cleanField(r, "fecha_venta"));
  return changed;
}

function parsePoblaSql() {
  const db = {
    PAIS: [],
    REGION: [],
    CIUDAD: [],
    LOCALIDAD: [],
    CALLE: [],
    SUCURSAL: [],
    CARGO: [],
    EMPLEADO: [],
    CATEGORIA_EVENTO: [],
    TIPO_EVENTO: [],
    EVENTO: [],
    INSCRIPCION: [],
    CATEGORIA_PRODUCTO: [],
    EDITORIAL: [],
    MARCA: [],
    IDIOMA: [],
    PROVEEDOR: [],
    PRODUCTO: [],
    STOCK: [],
    CLIENTE: [],
    METODO_PAGO: [],
    TIPO_REVIEW: [],
    REVIEW: [],
    VENTA: [],
    N_N_VENTA_PRODUCTO: [],
    PAGO: [],
    AUDITORIA_VENTAS: [],
  };

  if (!fs.existsSync(POBLA_SQL_PATH)) {
    return db;
  }

  const rawSql = fs.readFileSync(POBLA_SQL_PATH, "utf-8");
  const lines = rawSql.split(/\r?\n/);
  const insertRe = /^INSERT INTO\s+([A-Z0-9_]+)\s*\(([^)]+)\)\s*VALUES\s*\((.+)\)\s*;(?:\s*--.*)?$/i;

  for (const line of lines) {
    const trimmed = line.trim();
    const match = trimmed.match(insertRe);
    if (!match) continue;

    const table = match[1].toUpperCase();
    if (!db[table]) continue;

    const columns = match[2].split(",").map((c) => c.trim().toLowerCase());
    const values = splitSqlValues(match[3]);
    const row = {};

    if (table !== "N_N_VENTA_PRODUCTO") {
      row.id = db[table].length + 1;
    }
    columns.forEach((col, idx) => {
      row[col] = values[idx] ?? null;
    });
    if (table === "N_N_VENTA_PRODUCTO" && row.cantidad == null) {
      row.cantidad = 1;
    }
    db[table].push(row);
  }

  // Generar STOCK equivalente al CROSS JOIN de poblar_tablas.sql (1..4 unidades)
  for (const suc of db.SUCURSAL) {
    for (const prod of db.PRODUCTO) {
      db.STOCK.push({
        id: db.STOCK.length + 1,
        stock_disponible: ((suc.id + prod.id) % 4) + 1,
        stock_minimo: 5,
        sucursal_id: suc.id,
        producto_id: prod.id,
      });
    }
  }

  return db;
}

function nextId(rows) {
  return rows.reduce((max, r) => Math.max(max, Number(r.id) || 0), 0) + 1;
}

function fullPersonName(row) {
  return [
    row.primer_nombre,
    row.segundo_nombre,
    row.primer_apellido,
    row.segundo_apellido,
  ]
    .filter(Boolean)
    .join(" ");
}

async function fetchRefCursor(resultSet) {
  const rows = [];
  try {
    while (true) {
      const batch = await resultSet.getRows(100);
      if (!batch || batch.length === 0) break;
      rows.push(...batch);
    }
  } finally {
    await resultSet.close();
  }
  return rows;
}

export class SqlStore {
  constructor() {
    this.engine = "local-sql-json";
    this.pool = null;
    this.oracleError = null;
    this._localDb = null;
  }

  async init() {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    this._ensureLocalDb();

    if (ORACLE_DSN && ORACLE_USER && ORACLE_PASSWORD) {
      try {
        const poolConfig = {
          user: ORACLE_USER,
          password: ORACLE_PASSWORD,
          connectString: ORACLE_DSN,
          poolMin: 1,
          poolMax: 4,
        };
        if (ORACLE_WALLET_DIR) {
          if (!fs.existsSync(ORACLE_WALLET_DIR)) {
            throw new Error(`La carpeta del Wallet no existe: ${ORACLE_WALLET_DIR}`);
          }
          poolConfig.configDir = ORACLE_WALLET_DIR;
          poolConfig.walletLocation = ORACLE_WALLET_DIR;
          if (ORACLE_WALLET_PASSWORD) {
            poolConfig.walletPassword = ORACLE_WALLET_PASSWORD;
          }
        }
        this.pool = await oracledb.createPool(poolConfig);
        const conn = await this.pool.getConnection();
        await conn.execute("SELECT 1 AS OK FROM DUAL");
        await conn.close();
        this.engine = "oracle";
        this.oracleError = null;
      } catch (err) {
        this.oracleError = err.message;
        this.engine = "local-sql-json";
        console.warn(`[SQL] No se pudo conectar a Oracle (${err.message}). Usando respaldo local.`);
      }
    }
  }

  _ensureLocalDb() {
    if (fs.existsSync(SQL_LOCAL_JSON_PATH)) {
      this._localDb = JSON.parse(fs.readFileSync(SQL_LOCAL_JSON_PATH, "utf-8"));
      if (normalizeLocalDbTemporals(this._localDb)) {
        this._saveLocalDb();
      }
      return;
    }
    this._localDb = parsePoblaSql();
    this._saveLocalDb();
  }

  _saveLocalDb() {
    fs.mkdirSync(path.dirname(SQL_LOCAL_JSON_PATH), { recursive: true });
    fs.writeFileSync(SQL_LOCAL_JSON_PATH, JSON.stringify(this._localDb, null, 2), "utf-8");
  }

  async _withOracle(fn) {
    const conn = await this.pool.getConnection();
    try {
      return await fn(conn);
    } finally {
      await conn.close();
    }
  }

  getStatus() {
    const counts = this._localDb
      ? {
          sucursales: this._localDb.SUCURSAL.length,
          productos: this._localDb.PRODUCTO.length,
          eventos: this._localDb.EVENTO.length,
          ventas: this._localDb.VENTA.length,
        }
      : {};
    return {
      motor: this.engine,
      oracle_configurado: Boolean(ORACLE_DSN && ORACLE_USER && ORACLE_PASSWORD),
      oracle_wallet_configurado: Boolean(ORACLE_WALLET_DIR),
      oracle_error: this.oracleError,
      respaldo_local: path.basename(SQL_LOCAL_JSON_PATH),
      resumen: counts,
    };
  }

  async listSucursales() {
    if (this.engine === "oracle") {
      return this._withOracle(async (conn) => {
        const res = await conn.execute(`
          SELECT s.id, s.nombre, s.numero_contacto, s.email_contacto,
                 TO_CHAR(s.hora_apertura, 'HH24:MI') AS apertura,
                 TO_CHAR(s.hora_cierre, 'HH24:MI') AS cierre,
                 c.nombre AS direccion, l.nombre AS comuna,
                 ci.nombre AS ciudad, r.nombre AS region
          FROM SUCURSAL s
          JOIN CALLE c ON s.CALLE_id = c.id
          JOIN LOCALIDAD l ON c.LOCALIDAD_id = l.id
          JOIN CIUDAD ci ON c.CIUDAD_id = ci.id
          JOIN REGION r ON ci.REGION_id = r.id
          ORDER BY s.id
        `);
        const empRes = await conn.execute(`
          SELECT e.sucursal_id, e.primer_nombre, e.primer_apellido, cg.nombre AS cargo
          FROM EMPLEADO e
          JOIN CARGO cg ON e.CARGO_id = cg.id
          ORDER BY e.id
        `);
        return res.rows.map((s) => ({
          id: s.ID,
          nombre: s.NOMBRE,
          numero_contacto: s.NUMERO_CONTACTO,
          email_contacto: s.EMAIL_CONTACTO,
          horario: `${s.APERTURA} - ${s.CIERRE} hrs`,
          direccion: s.DIRECCION,
          comuna: s.COMUNA,
          ciudad: s.CIUDAD,
          region: s.REGION,
          equipo: empRes.rows
            .filter((e) => e.SUCURSAL_ID === s.ID)
            .map((e) => ({ nombre: `${e.PRIMER_NOMBRE} ${e.PRIMER_APELLIDO}`, cargo: e.CARGO })),
        }));
      });
    }

    const db = this._localDb;
    return db.SUCURSAL.map((s) => {
      const calle = db.CALLE.find((c) => c.id === s.calle_id) || {};
      const loc = db.LOCALIDAD.find((l) => l.id === calle.localidad_id) || {};
      const ciu = db.CIUDAD.find((c) => c.id === calle.ciudad_id) || {};
      const reg = db.REGION.find((r) => r.id === ciu.region_id) || {};
      const apertura = String(s.hora_apertura || "").slice(11, 16) || "10:00";
      const cierre = String(s.hora_cierre || "").slice(11, 16) || "20:00";
      const equipo = db.EMPLEADO.filter((e) => e.sucursal_id === s.id).map((e) => {
        const cargo = db.CARGO.find((c) => c.id === e.cargo_id);
        return {
          nombre: `${e.primer_nombre} ${e.primer_apellido}`,
          cargo: cargo ? cargo.nombre : "Colaborador",
        };
      });
      return {
        id: s.id,
        nombre: s.nombre,
        numero_contacto: s.numero_contacto,
        email_contacto: s.email_contacto,
        horario: `${apertura} - ${cierre} hrs`,
        direccion: calle.nombre || "",
        comuna: loc.nombre || "",
        ciudad: ciu.nombre || "",
        region: reg.nombre || "",
        equipo,
      };
    });
  }

  async listClientes() {
    if (this.engine === "oracle") {
      return this._withOracle(async (conn) => {
        const res = await conn.execute(`
          SELECT id, primer_nombre, segundo_nombre, primer_apellido, segundo_apellido, rut, email, telefono
          FROM CLIENTE ORDER BY id
        `);
        return res.rows.map((c) => ({
          id: c.ID,
          nombre: fullPersonName({
            primer_nombre: c.PRIMER_NOMBRE,
            segundo_nombre: c.SEGUNDO_NOMBRE,
            primer_apellido: c.PRIMER_APELLIDO,
            segundo_apellido: c.SEGUNDO_APELLIDO,
          }),
          rut: c.RUT,
          email: c.EMAIL,
          telefono: c.TELEFONO,
        }));
      });
    }
    return this._localDb.CLIENTE.map((c) => ({
      id: c.id,
      nombre: fullPersonName(c),
      rut: c.rut,
      email: c.email,
      telefono: c.telefono,
    }));
  }

  async listEmpleados() {
    if (this.engine === "oracle") {
      return this._withOracle(async (conn) => {
        const res = await conn.execute(`
          SELECT e.id, e.primer_nombre, e.segundo_nombre, e.primer_apellido, e.segundo_apellido,
                 cg.nombre AS cargo, s.id AS sucursal_id, s.nombre AS sucursal
          FROM EMPLEADO e
          JOIN CARGO cg ON e.CARGO_id = cg.id
          JOIN SUCURSAL s ON e.SUCURSAL_id = s.id
          ORDER BY e.id
        `);
        return res.rows.map((e) => ({
          id: e.ID,
          nombre: fullPersonName({
            primer_nombre: e.PRIMER_NOMBRE,
            segundo_nombre: e.SEGUNDO_NOMBRE,
            primer_apellido: e.PRIMER_APELLIDO,
            segundo_apellido: e.SEGUNDO_APELLIDO,
          }),
          cargo: e.CARGO,
          sucursal_id: e.SUCURSAL_ID,
          sucursal: e.SUCURSAL,
        }));
      });
    }
    const db = this._localDb;
    return db.EMPLEADO.map((e) => {
      const cargo = db.CARGO.find((c) => c.id === e.cargo_id);
      const suc = db.SUCURSAL.find((s) => s.id === e.sucursal_id);
      return {
        id: e.id,
        nombre: fullPersonName(e),
        cargo: cargo?.nombre || "",
        sucursal_id: e.sucursal_id,
        sucursal: suc?.nombre || "",
      };
    });
  }

  async listMetodosPago() {
    if (this.engine === "oracle") {
      return this._withOracle(async (conn) => {
        const res = await conn.execute("SELECT id, nombre FROM METODO_PAGO ORDER BY id");
        return res.rows.map((m) => ({ id: m.ID, nombre: m.NOMBRE }));
      });
    }
    return this._localDb.METODO_PAGO.map((m) => ({ id: m.id, nombre: m.nombre }));
  }

  async listProductos({ sucursalId = null, categoria = null, q = null } = {}) {
    if (this.engine === "oracle") {
      return this._withOracle(async (conn) => {
        const prodRes = await conn.execute(`
          SELECT p.id, p.sku, p.nombre_producto, p.precio, p.min_jugadores, p.max_jugadores, p.descripcion,
                 ed.nombre AS editorial, m.nombre AS marca, idm.nombre AS idioma, cp.nombre AS categoria
          FROM PRODUCTO p
          JOIN EDITORIAL ed ON p.EDITORIAL_id = ed.id
          JOIN MARCA m ON p.MARCA_id = m.id
          JOIN IDIOMA idm ON p.IDIOMA_id = idm.id
          JOIN CATEGORIA_PRODUCTO cp ON p.CATEGORIA_PRODUCTO_id = cp.id
          ORDER BY p.id
        `);
        const stockRes = await conn.execute("SELECT producto_id, sucursal_id, stock_disponible, stock_minimo FROM STOCK");

        const stockMap = new Map();
        const minStockMap = new Map();
        for (const s of stockRes.rows) {
          if (!stockMap.has(s.PRODUCTO_ID)) stockMap.set(s.PRODUCTO_ID, {});
          stockMap.get(s.PRODUCTO_ID)[String(s.SUCURSAL_ID)] = s.STOCK_DISPONIBLE;
          if (!minStockMap.has(s.PRODUCTO_ID)) minStockMap.set(s.PRODUCTO_ID, s.STOCK_MINIMO);
        }

        let items = prodRes.rows.map((p) => {
          const sMap = stockMap.get(p.ID) || {};
          const item = {
            id: p.ID,
            sku: p.SKU,
            nombre: p.NOMBRE_PRODUCTO,
            precio: p.PRECIO,
            minJugadores: p.MIN_JUGADORES,
            maxJugadores: p.MAX_JUGADORES,
            descripcion: p.DESCRIPCION,
            editorial: p.EDITORIAL,
            marca: p.MARCA,
            idioma: p.IDIOMA,
            categoria: p.CATEGORIA,
            stockMinimo: minStockMap.get(p.ID) ?? 5,
            destacado: [1, 2, 4, 7, 9, 19].includes(p.ID),
            stockPorSucursal: sMap,
          };
          if (sucursalId !== null) {
            item.stockEnSucursal = sMap[String(sucursalId)] ?? 0;
          }
          return item;
        });

        if (categoria && categoria !== "Todas") {
          items = items.filter((i) => i.categoria === categoria);
        }
        if (q && q.trim()) {
          const term = q.trim().toLowerCase();
          items = items.filter((i) =>
            `${i.nombre} ${i.sku} ${i.marca} ${i.editorial} ${i.categoria} ${i.descripcion}`.toLowerCase().includes(term)
          );
        }
        return items;
      });
    }

    const db = this._localDb;
    let items = db.PRODUCTO.map((p) => {
      const ed = db.EDITORIAL.find((x) => x.id === p.editorial_id);
      const mar = db.MARCA.find((x) => x.id === p.marca_id);
      const idm = db.IDIOMA.find((x) => x.id === p.idioma_id);
      const cat = db.CATEGORIA_PRODUCTO.find((x) => x.id === p.categoria_producto_id);
      const stockRows = db.STOCK.filter((st) => st.producto_id === p.id);
      const stockPorSucursal = {};
      for (const s of stockRows) {
        stockPorSucursal[String(s.sucursal_id)] = s.stock_disponible;
      }

      const item = {
        id: p.id,
        sku: p.sku,
        nombre: p.nombre_producto,
        precio: p.precio,
        minJugadores: p.min_jugadores,
        maxJugadores: p.max_jugadores,
        descripcion: p.descripcion,
        editorial: ed?.nombre || "",
        marca: mar?.nombre || "",
        idioma: idm?.nombre || "",
        categoria: cat?.nombre || "",
        stockMinimo: stockRows[0]?.stock_minimo ?? 5,
        destacado: [1, 2, 4, 7, 9, 19].includes(p.id),
        stockPorSucursal,
      };
      if (sucursalId !== null) {
        item.stockEnSucursal = stockPorSucursal[String(sucursalId)] ?? 0;
      }
      return item;
    });

    if (categoria && categoria !== "Todas") {
      items = items.filter((i) => i.categoria === categoria);
    }
    if (q && q.trim()) {
      const term = q.trim().toLowerCase();
      items = items.filter((i) =>
        `${i.nombre} ${i.sku} ${i.marca} ${i.editorial} ${i.categoria} ${i.descripcion}`.toLowerCase().includes(term)
      );
    }
    return items;
  }

  async prCantidadDeJugadores(cantidadBuscada) {
    if (this.engine === "oracle") {
      return this._withOracle(async (conn) => {
        let cursorRows;
        try {
          const res = await conn.execute(
            "BEGIN pkg_producto.pr_cantidad_de_jugadores(:cant, :cur); END;",
            {
              cant: cantidadBuscada,
              cur: { dir: oracledb.BIND_OUT, type: oracledb.CURSOR },
            }
          );
          cursorRows = await fetchRefCursor(res.outBinds.cur);
        } catch (err) {
          throw new SqlBusinessError(err.message, 400);
        }

        const stockRes = await conn.execute(
          "SELECT producto_id, sucursal_id, stock_disponible, stock_minimo FROM STOCK"
        );
        const stockMap = new Map();
        const minStockMap = new Map();
        for (const s of stockRes.rows) {
          if (!stockMap.has(s.PRODUCTO_ID)) stockMap.set(s.PRODUCTO_ID, {});
          stockMap.get(s.PRODUCTO_ID)[String(s.SUCURSAL_ID)] = s.STOCK_DISPONIBLE;
          if (!minStockMap.has(s.PRODUCTO_ID)) minStockMap.set(s.PRODUCTO_ID, s.STOCK_MINIMO);
        }

        const productos = cursorRows.map((p) => ({
          id: p.ID,
          sku: p.SKU,
          nombre: p.NOMBRE_PRODUCTO,
          precio: p.PRECIO,
          minJugadores: p.MIN_JUGADORES,
          maxJugadores: p.MAX_JUGADORES,
          descripcion: p.DESCRIPCION,
          editorial: p.EDITORIAL,
          marca: p.MARCA,
          idioma: p.IDIOMA,
          categoria: p.CATEGORIA,
          stockMinimo: minStockMap.get(p.ID) ?? 5,
          destacado: [1, 2, 4, 7, 9, 19].includes(p.ID),
          stockPorSucursal: stockMap.get(p.ID) || {},
        }));

        return {
          procedimiento: "pkg_producto.pr_cantidad_de_jugadores",
          origen_datos: "SYS_REFCURSOR",
          parametro_p_cantidad_buscada: cantidadBuscada,
          total_encontrados: productos.length,
          productos,
        };
      });
    }
    const productos = await this.listProductos();
    const filtrados = productos.filter((p) => p.minJugadores === cantidadBuscada);
    return {
      procedimiento: "pkg_producto.pr_cantidad_de_jugadores",
      parametro_p_cantidad_buscada: cantidadBuscada,
      total_encontrados: filtrados.length,
      productos: filtrados,
    };
  }

  async getResumenGlobalProducto(productoId) {
    const productos = await this.listProductos();
    const prod = productos.find((p) => p.id === productoId);
    if (!prod) {
      throw new SqlBusinessError(`El producto ID ${productoId} no existe.`, 404);
    }
    const sucursales = await this.listSucursales();
    const detalle = sucursales.map((s) => ({
      sucursal_id: s.id,
      sucursal: s.nombre,
      stock_disponible: prod.stockPorSucursal[String(s.id)] ?? 0,
      stock_minimo: prod.stockMinimo,
    }));

    let stockGlobal = detalle.reduce((acc, d) => acc + d.stock_disponible, 0);
    if (this.engine === "oracle") {
      stockGlobal = await this._withOracle(async (conn) => {
        const res = await conn.execute(
          "SELECT pkg_producto.fn_stock_global_producto(:id) AS STOCK_GLOBAL FROM DUAL",
          { id: productoId }
        );
        return Number(res.rows[0]?.STOCK_GLOBAL ?? stockGlobal);
      });
    }

    return {
      id: prod.id,
      sku: prod.sku,
      juego: prod.nombre,
      precio: prod.precio,
      stock_global: stockGlobal,
      categoria: prod.categoria,
      marca: prod.marca,
      detalle_por_sucursal: detalle,
    };
  }

  async prReporteStockCritico() {
    if (this.engine === "oracle") {
      return this._withOracle(async (conn) => {
        const res = await conn.execute(
          "BEGIN PKG_TOP7_VENTA.PR_REPORTE_STOCK_CRITICO(:cur); END;",
          { cur: { dir: oracledb.BIND_OUT, type: oracledb.CURSOR } }
        );
        const cursorRows = await fetchRefCursor(res.outBinds.cur);
        const alertas = cursorRows.map((r) => ({
          sucursal_id: r.SUCURSAL_ID,
          nombre_sucursal: r.NOMBRE_SUCURSAL,
          producto_id: r.PRODUCTO_ID,
          sku: r.SKU,
          nombre_producto: r.NOMBRE_PRODUCTO,
          stock_disponible: r.STOCK_DISPONIBLE,
          stock_minimo: r.STOCK_MINIMO,
        }));
        return {
          procedimiento: "PKG_TOP7_VENTA.PR_REPORTE_STOCK_CRITICO",
          origen_datos: "SYS_REFCURSOR",
          total_alertas: alertas.length,
          alertas,
        };
      });
    }
    const productos = await this.listProductos();
    const sucursales = await this.listSucursales();
    const alertas = [];
    for (const s of sucursales) {
      for (const p of productos) {
        const disp = p.stockPorSucursal[String(s.id)] ?? 0;
        if (disp <= p.stockMinimo) {
          alertas.push({
            sucursal_id: s.id,
            nombre_sucursal: s.nombre,
            producto_id: p.id,
            sku: p.sku,
            nombre_producto: p.nombre,
            stock_disponible: disp,
            stock_minimo: p.stockMinimo,
          });
        }
      }
    }
    return {
      procedimiento: "PKG_TOP7_VENTA.PR_REPORTE_STOCK_CRITICO",
      total_alertas: alertas.length,
      alertas,
    };
  }

  async fTotalVentasHistorico() {
    if (this.engine === "oracle") {
      return this._withOracle(async (conn) => {
        const res = await conn.execute(`
          SELECT PKG_TOP7_VENTA.F_TOTAL_VENTAS_HISTORICO() AS TOTAL_HISTORICO,
                 (SELECT COUNT(*) FROM VENTA) AS CANTIDAD_BOLETAS
          FROM DUAL
        `);
        const row = res.rows[0];
        const total = Number(row.TOTAL_HISTORICO || 0);
        return {
          funcion: "PKG_TOP7_VENTA.F_TOTAL_VENTAS_HISTORICO",
          total_historico: total,
          iva_estimado_19: Math.round(total * 0.19),
          cantidad_boletas: Number(row.CANTIDAD_BOLETAS || 0),
        };
      });
    }

    const ventas = this._localDb.VENTA;
    const total = ventas.reduce((acc, v) => acc + Number(v.total || 0), 0);
    return {
      funcion: "PKG_TOP7_VENTA.F_TOTAL_VENTAS_HISTORICO",
      total_historico: total,
      iva_estimado_19: Math.round(total * 0.19),
      cantidad_boletas: ventas.length,
    };
  }

  async fCalcularTotalVendidoEmpleadoPorMes(idEmpleado, mes, anio) {
    if (this.engine === "oracle") {
      return this._withOracle(async (conn) => {
        const res = await conn.execute(
          `SELECT PKG_TOP7_VENTA.F_CALCULAR_TOTAL_VENDIDO_EMPLEADO_POR_MES(:id, :mes, :anio) AS RESULTADO FROM DUAL`,
          { id: idEmpleado, mes, anio }
        );
        return {
          funcion: "PKG_TOP7_VENTA.F_CALCULAR_TOTAL_VENDIDO_EMPLEADO_POR_MES",
          empleado_id: idEmpleado,
          mes,
          anio,
          resultado_formateado: res.rows[0]?.RESULTADO || "",
        };
      });
    }

    const db = this._localDb;
    const emp = db.EMPLEADO.find((e) => e.id === idEmpleado);
    if (!emp) {
      throw new SqlBusinessError(`Empleado ID ${idEmpleado} no encontrado en el sistema.`, 404);
    }
    const matching = db.VENTA.filter((v) => {
      if (v.empleado_id !== idEmpleado) return false;
      const [y, m] = String(v.fecha_venta || "").split("-").map(Number);
      return y === anio && m === mes;
    });
    const total = matching.reduce((acc, v) => acc + Number(v.total || 0), 0);
    const nombre = fullPersonName(emp);
    return {
      funcion: "PKG_TOP7_VENTA.F_CALCULAR_TOTAL_VENDIDO_EMPLEADO_POR_MES",
      empleado_id: idEmpleado,
      empleado: nombre,
      mes,
      anio,
      total_vendido: total,
      cantidad_boletas: matching.length,
      resultado_formateado: `${nombre}: $${total}`,
    };
  }

  async listVentas(limit = 25) {
    if (this.engine === "oracle") {
      return this._withOracle(async (conn) => {
        const res = await conn.execute(
          `SELECT v.id, TO_CHAR(v.fecha_venta, 'YYYY-MM-DD') AS fecha_venta, v.total, v.nro_boleta,
                  s.nombre AS sucursal, mp.nombre AS metodo_pago,
                  c.primer_nombre || ' ' || c.primer_apellido AS cliente,
                  e.primer_nombre || ' ' || e.primer_apellido AS empleado
           FROM VENTA v
           JOIN SUCURSAL s ON v.SUCURSAL_id = s.id
           JOIN METODO_PAGO mp ON v.METODO_PAGO_id = mp.id
           JOIN CLIENTE c ON v.CLIENTE_id = c.id
           JOIN EMPLEADO e ON v.EMPLEADO_id = e.id
           ORDER BY v.id DESC
           FETCH FIRST :lim ROWS ONLY`,
          { lim: limit }
        );
        return res.rows.map((r) => ({
          id: r.ID,
          fecha_venta: r.FECHA_VENTA,
          total: r.TOTAL,
          nro_boleta: r.NRO_BOLETA,
          sucursal: r.SUCURSAL,
          metodo_pago: r.METODO_PAGO,
          cliente: r.CLIENTE,
          empleado: r.EMPLEADO,
        }));
      });
    }

    const db = this._localDb;
    return [...db.VENTA]
      .sort((a, b) => b.id - a.id)
      .slice(0, limit)
      .map((v) => {
        const suc = db.SUCURSAL.find((s) => s.id === v.sucursal_id);
        const mp = db.METODO_PAGO.find((m) => m.id === v.metodo_pago_id);
        const cli = db.CLIENTE.find((c) => c.id === v.cliente_id);
        const emp = db.EMPLEADO.find((e) => e.id === v.empleado_id);
        return {
          id: v.id,
          fecha_venta: v.fecha_venta,
          total: v.total,
          nro_boleta: v.nro_boleta,
          sucursal: suc?.nombre || "",
          metodo_pago: mp?.nombre || "",
          cliente: cli ? `${cli.primer_nombre} ${cli.primer_apellido}` : "",
          empleado: emp ? `${emp.primer_nombre} ${emp.primer_apellido}` : "",
        };
      });
  }

  async crearVenta(payload) {
    const sucursalId = Number(payload.sucursal_id || 1);
    const clienteId = Number(payload.cliente_id || 1);
    const metodoPagoId = Number(payload.metodo_pago_id || 5);
    const empleadoId = Number(payload.empleado_id || (sucursalId === 1 ? 2 : sucursalId === 2 ? 6 : 10));
    const rawItems = Array.isArray(payload.items) ? payload.items : [];
    const aggregatedMap = new Map();
    for (const item of rawItems) {
      const productoId = Number(item.producto_id);
      const cantidad = Math.max(1, Math.floor(Number(item.cantidad || 1)));
      if (!Number.isInteger(productoId) || productoId <= 0) {
        throw new SqlBusinessError("ID de producto inválido en el carrito.");
      }
      aggregatedMap.set(productoId, (aggregatedMap.get(productoId) || 0) + cantidad);
    }
    const items = Array.from(aggregatedMap, ([producto_id, cantidad]) => ({ producto_id, cantidad }));

    if (items.length === 0) {
      throw new SqlBusinessError("La venta debe incluir al menos un producto.");
    }

    if (this.engine === "oracle") {
      return this._withOracle(async (conn) => {
        const sucRes = await conn.execute("SELECT id, nombre, calle_id FROM SUCURSAL WHERE id = :id", { id: sucursalId });
        if (!sucRes.rows.length) throw new SqlBusinessError("La sucursal indicada no existe.", 404);
        const mpRes = await conn.execute("SELECT nombre FROM METODO_PAGO WHERE id = :id", { id: metodoPagoId });
        if (!mpRes.rows.length) throw new SqlBusinessError("Método de pago no válido.", 400);

        const calleRes = await conn.execute("SELECT nombre FROM CALLE WHERE id = :id", { id: sucRes.rows[0].CALLE_ID });
        const maxBoletaRes = await conn.execute("SELECT NVL(MAX(id), 100) AS MAX_ID FROM VENTA");
        const nroBoleta = `B-${100511 + Number(maxBoletaRes.rows[0].MAX_ID)}`;

        const insertVenta = await conn.execute(
          `INSERT INTO VENTA (fecha_venta, total, nro_boleta, SUCURSAL_id, CLIENTE_id, METODO_PAGO_id, EMPLEADO_id)
           VALUES (SYSDATE, 0, :boleta, :suc, :cli, :mp, :emp)
           RETURNING id INTO :new_id`,
          {
            boleta: nroBoleta,
            suc: sucursalId,
            cli: clienteId,
            mp: metodoPagoId,
            emp: empleadoId,
            new_id: { dir: oracledb.BIND_OUT, type: oracledb.NUMBER },
          }
        );
        const ventaId = insertVenta.outBinds.new_id[0];

        let total = 0;
        const detalle = [];
        try {
          for (const item of items) {
            const productoId = Number(item.producto_id);
            const cantidad = Math.max(1, Number(item.cantidad || 1));
            const prodRes = await conn.execute("SELECT nombre_producto, precio FROM PRODUCTO WHERE id = :id", { id: productoId });
            if (!prodRes.rows.length) throw new SqlBusinessError(`Producto ID ${productoId} no existe.`, 404);

            const precio = Number(prodRes.rows[0].PRECIO);
            const nombre = prodRes.rows[0].NOMBRE_PRODUCTO;

            // Inserta en N_N_VENTA_PRODUCTO con cantidad: tgr_modificar_stock valida FOR UPDATE y descuenta stock atomicamente
            await conn.execute(
              "INSERT INTO N_N_VENTA_PRODUCTO (VENTA_ID, PRODUCTO_ID, CANTIDAD) VALUES (:v, :p, :c)",
              { v: ventaId, p: productoId, c: cantidad }
            );

            await conn.execute(
              "INSERT INTO PAGO (cantidad, precio_unitario, descuento_aplicado, VENTA_id) VALUES (:c, :pu, 0, :v)",
              { c: cantidad, pu: precio, v: ventaId }
            );

            const subtotal = precio * cantidad;
            total += subtotal;
            detalle.push({ producto_id: productoId, nombre, cantidad, precio_unitario: precio, subtotal });
          }

          await conn.execute("UPDATE VENTA SET TOTAL = :t WHERE id = :id", { t: total, id: ventaId });
          await conn.commit();
        } catch (err) {
          await conn.rollback();
          if (err instanceof SqlBusinessError) throw err;
          throw new SqlBusinessError(err.message, 400);
        }

        return {
          venta_id: ventaId,
          nro_boleta: nroBoleta,
          sucursal: sucRes.rows[0].NOMBRE,
          direccion: calleRes.rows[0]?.NOMBRE || "",
          metodo_pago: mpRes.rows[0].NOMBRE,
          total,
          detalle,
        };
      });
    }

    // Modo respaldo local con validación atómica equivalente al trigger tgr_modificar_stock
    const db = this._localDb;
    const suc = db.SUCURSAL.find((s) => s.id === sucursalId);
    if (!suc) throw new SqlBusinessError("La sucursal indicada no existe.", 404);
    const mp = db.METODO_PAGO.find((m) => m.id === metodoPagoId);
    if (!mp) throw new SqlBusinessError("Método de pago no válido.", 400);
    const calle = db.CALLE.find((c) => c.id === suc.calle_id);

    const validatedLines = [];
    for (const item of items) {
      const productoId = Number(item.producto_id);
      const cantidad = Math.max(1, Number(item.cantidad || 1));
      const prod = db.PRODUCTO.find((p) => p.id === productoId);
      if (!prod) throw new SqlBusinessError(`Producto ID ${productoId} no existe.`, 404);
      const stockRow = db.STOCK.find((st) => st.producto_id === productoId && st.sucursal_id === sucursalId);
      if (!stockRow) throw new SqlBusinessError(`No existe registro de stock para ${prod.nombre_producto} en ${suc.nombre}.`, 400);
      if (stockRow.stock_disponible < cantidad) {
        throw new SqlBusinessError(`Stock insuficiente para ${prod.nombre_producto} (disponible: ${stockRow.stock_disponible}).`, 400);
      }
      validatedLines.push({ prod, stockRow, cantidad });
    }

    const ventaId = nextId(db.VENTA);
    const nroBoleta = `B-${100511 + ventaId}`;
    let total = 0;
    const detalle = [];

    for (const line of validatedLines) {
      line.stockRow.stock_disponible -= line.cantidad;
      const subtotal = line.prod.precio * line.cantidad;
      total += subtotal;
      db.N_N_VENTA_PRODUCTO.push({ venta_id: ventaId, producto_id: line.prod.id, cantidad: line.cantidad });
      db.PAGO.push({
        id: nextId(db.PAGO),
        cantidad: line.cantidad,
        precio_unitario: line.prod.precio,
        descuento_aplicado: 0,
        venta_id: ventaId,
      });
      detalle.push({
        producto_id: line.prod.id,
        nombre: line.prod.nombre_producto,
        cantidad: line.cantidad,
        precio_unitario: line.prod.precio,
        subtotal,
      });
    }

    const fechaVenta = new Date().toISOString().slice(0, 10);
    db.VENTA.push({
      id: ventaId,
      fecha_venta: fechaVenta,
      total,
      nro_boleta: nroBoleta,
      sucursal_id: sucursalId,
      cliente_id: clienteId,
      metodo_pago_id: metodoPagoId,
      empleado_id: empleadoId,
    });

    db.AUDITORIA_VENTAS.push({
      id: nextId(db.AUDITORIA_VENTAS),
      evento: "INSERT",
      venta_id: ventaId,
      nro_boleta: nroBoleta,
      total_registrado: total,
      fecha_log: new Date().toISOString(),
    });

    this._saveLocalDb();

    return {
      venta_id: ventaId,
      nro_boleta: nroBoleta,
      sucursal: suc.nombre,
      direccion: calle?.nombre || "",
      metodo_pago: mp.nombre,
      total,
      detalle,
    };
  }

  async prSumarCompra(ventaId, productoId, cantidad = 1) {
    const qty = Math.floor(Number(cantidad));
    if (!Number.isInteger(qty) || qty <= 0) {
      throw new SqlBusinessError("La cantidad debe ser un entero positivo.", 400);
    }

    if (this.engine === "oracle") {
      return this._withOracle(async (conn) => {
        try {
          await conn.execute(
            "BEGIN PKG_TOP7_VENTA.PR_SUMAR_COMPRA(:p_prod, :p_venta, :p_cant); END;",
            { p_prod: productoId, p_venta: ventaId, p_cant: qty }
          );
          await conn.commit();
        } catch (err) {
          await conn.rollback();
          throw new SqlBusinessError(err.message, 400);
        }
        const vRes = await conn.execute("SELECT total FROM VENTA WHERE id = :id", { id: ventaId });
        return {
          procedimiento: "PKG_TOP7_VENTA.PR_SUMAR_COMPRA",
          venta_id: ventaId,
          producto_id: productoId,
          cantidad: qty,
          nuevo_total: vRes.rows[0]?.TOTAL ?? 0,
        };
      });
    }

    const db = this._localDb;
    const venta = db.VENTA.find((v) => v.id === ventaId);
    if (!venta) throw new SqlBusinessError(`La venta ${ventaId} no existe.`, 404);
    const prod = db.PRODUCTO.find((p) => p.id === productoId);
    if (!prod) throw new SqlBusinessError(`El producto ${productoId} no existe.`, 404);

    const yaExiste = db.N_N_VENTA_PRODUCTO.some((n) => n.venta_id === ventaId && n.producto_id === productoId);
    if (yaExiste) {
      throw new SqlBusinessError(`El producto ID ${productoId} ya está registrado en la venta ID ${ventaId}.`, 400);
    }

    const stockRow = db.STOCK.find((s) => s.producto_id === productoId && s.sucursal_id === venta.sucursal_id);
    if (!stockRow || stockRow.stock_disponible < qty) {
      throw new SqlBusinessError(`Stock insuficiente para el producto ID ${productoId}.`, 400);
    }

    stockRow.stock_disponible -= qty;
    db.N_N_VENTA_PRODUCTO.push({ venta_id: ventaId, producto_id: productoId, cantidad: qty });
    venta.total += prod.precio * qty;
    db.AUDITORIA_VENTAS.push({
      id: nextId(db.AUDITORIA_VENTAS),
      evento: "UPDATE",
      venta_id: ventaId,
      nro_boleta: venta.nro_boleta,
      total_registrado: venta.total,
      fecha_log: new Date().toISOString(),
    });
    this._saveLocalDb();

    return {
      procedimiento: "PKG_TOP7_VENTA.PR_SUMAR_COMPRA",
      venta_id: ventaId,
      producto_id: productoId,
      cantidad: qty,
      nuevo_total: venta.total,
    };
  }

  async listAuditoriaVentas(limit = 20) {
    if (this.engine === "oracle") {
      return this._withOracle(async (conn) => {
        const res = await conn.execute(
          `SELECT id, evento, total_ventas, monto_acumulado, usuario_bd,
                  TO_CHAR(fecha_log, 'YYYY-MM-DD HH24:MI:SS') AS fecha_log
           FROM AUDITORIA_VENTAS
           ORDER BY id DESC
           FETCH FIRST :lim ROWS ONLY`,
          { lim: limit }
        );
        return res.rows.map((r) => ({
          id: r.ID,
          evento: r.EVENTO,
          total_ventas: r.TOTAL_VENTAS,
          monto_acumulado: r.MONTO_ACUMULADO,
          usuario_bd: r.USUARIO_BD,
          fecha_log: r.FECHA_LOG,
        }));
      });
    }
    return [...this._localDb.AUDITORIA_VENTAS].sort((a, b) => b.id - a.id).slice(0, limit);
  }

  async listEventos() {
    if (this.engine === "oracle") {
      return this._withOracle(async (conn) => {
        const res = await conn.execute(`
          SELECT e.id, e.nombre, e.descripcion, s.id AS sucursal_id, s.nombre AS sucursal_nombre,
                 ce.nombre AS categoria, te.cupo_maximo,
                 TO_CHAR(te.inicio_evento, 'YYYY-MM-DD HH24:MI') AS inicio_iso,
                 TO_CHAR(te.final_evento, 'HH24:MI') AS fin_hora,
                 (SELECT COUNT(*) FROM INSCRIPCION i WHERE i.EVENTO_id = e.id) AS inscritos
          FROM EVENTO e
          JOIN TIPO_EVENTO te ON e.TIPO_EVENTO_id = te.id
          JOIN CATEGORIA_EVENTO ce ON te.CATEGORIA_EVENTO_id = ce.id
          JOIN SUCURSAL s ON e.SUCURSAL_id = s.id
          ORDER BY e.id DESC
        `);
        return res.rows.map((ev) => ({
          id: ev.ID,
          nombre: ev.NOMBRE,
          descripcion: ev.DESCRIPCION,
          sucursal_id: ev.SUCURSAL_ID,
          sucursal_nombre: ev.SUCURSAL_NOMBRE,
          categoria: ev.CATEGORIA,
          cupo_maximo: ev.CUPO_MAXIMO,
          fecha: formatEventDate(ev.INICIO_ISO),
          horario: `${String(ev.INICIO_ISO).slice(11, 16)} - ${ev.FIN_HORA}`,
          inscritos: Number(ev.INSCRITOS || 0),
        }));
      });
    }

    const db = this._localDb;
    return [...db.EVENTO]
      .sort((a, b) => b.id - a.id)
      .map((ev) => {
        const te = db.TIPO_EVENTO.find((t) => t.id === ev.tipo_evento_id) || {};
        const ce = db.CATEGORIA_EVENTO.find((c) => c.id === te.categoria_evento_id) || {};
        const suc = db.SUCURSAL.find((s) => s.id === ev.sucursal_id) || {};
        const inscritos = db.INSCRIPCION.filter((i) => i.evento_id === ev.id).length;
        const hIni = String(te.inicio_evento || "").slice(11, 16) || "19:00";
        const hFin = String(te.final_evento || "").slice(11, 16) || "23:00";
        return {
          id: ev.id,
          nombre: ev.nombre,
          descripcion: ev.descripcion,
          sucursal_id: ev.sucursal_id,
          sucursal_nombre: suc.nombre || "",
          categoria: ce.nombre || "Torneo",
          cupo_maximo: te.cupo_maximo || 16,
          fecha: formatEventDate(te.inicio_evento),
          horario: `${hIni} - ${hFin}`,
          inscritos,
        };
      });
  }

  async crearEvento(payload) {
    const nombre = String(payload.nombre || "").trim();
    const categoriaNombre = String(payload.categoria || "Torneo").trim();
    const sucursalId = Number(payload.sucursal_id || 1);
    const fechaIso = String(payload.fecha || "2026-12-19").slice(0, 10);
    const horario = String(payload.horario || "19:00 - 23:00").trim();
    const cupoMaximo = Math.max(2, Number(payload.cupo_maximo || 16));
    const descripcion = String(payload.descripcion || "").trim();

    if (!nombre || !descripcion) {
      throw new SqlBusinessError("Debe indicar 'nombre' y 'descripcion' del torneo.");
    }

    const parseHourPart = (raw, fallback) => {
      const m = String(raw || "").match(/^(\d{1,2}):(\d{2})$/);
      if (!m) return fallback;
      const hh = Number(m[1]);
      const mm = Number(m[2]);
      if (hh < 0 || hh > 23 || mm < 0 || mm > 59) return fallback;
      return `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}:00`;
    };
    const [hIniRaw, hFinRaw] = horario.split("-").map((s) => s.trim());
    const hIni = parseHourPart(hIniRaw, "19:00:00");
    const hFin = parseHourPart(hFinRaw, "23:00:00");
    if (hFin <= hIni) {
      throw new SqlBusinessError("La hora de término del evento debe ser posterior a la hora de inicio.", 400);
    }
    const inicioTs = `${fechaIso} ${hIni}`;
    const finalTs = `${fechaIso} ${hFin}`;

    if (this.engine === "oracle") {
      return this._withOracle(async (conn) => {
        const catRes = await conn.execute(
          "SELECT id FROM CATEGORIA_EVENTO WHERE UPPER(nombre) = UPPER(:cat)",
          { cat: categoriaNombre }
        );
        const catId = catRes.rows[0]?.ID || 1;

        const teIns = await conn.execute(
          `INSERT INTO TIPO_EVENTO (nombre, inicio_evento, final_evento, cupo_maximo, descripcion, CATEGORIA_EVENTO_id)
           VALUES (:nom, TO_TIMESTAMP(:ini, 'YYYY-MM-DD HH24:MI:SS'), TO_TIMESTAMP(:fin, 'YYYY-MM-DD HH24:MI:SS'), :cupo, :descr, :cat)
           RETURNING id INTO :te_id`,
          {
            nom: nombre,
            ini: inicioTs,
            fin: finalTs,
            cupo: cupoMaximo,
            descr: descripcion,
            cat: catId,
            te_id: { dir: oracledb.BIND_OUT, type: oracledb.NUMBER },
          }
        );
        const teId = teIns.outBinds.te_id[0];

        const evIns = await conn.execute(
          `INSERT INTO EVENTO (nombre, descripcion, TIPO_EVENTO_id, SUCURSAL_id)
           VALUES (:nom, :descr, :te_id, :suc_id)
           RETURNING id INTO :ev_id`,
          {
            nom: nombre.slice(0, 50),
            descr: descripcion.slice(0, 300),
            te_id: teId,
            suc_id: sucursalId,
            ev_id: { dir: oracledb.BIND_OUT, type: oracledb.NUMBER },
          }
        );
        await conn.commit();
        const eventos = await this.listEventos();
        return eventos.find((e) => e.id === evIns.outBinds.ev_id[0]) || eventos[0];
      });
    }

    const db = this._localDb;
    const suc = db.SUCURSAL.find((s) => s.id === sucursalId);
    if (!suc) throw new SqlBusinessError("Sucursal no encontrada.", 404);
    const cat = db.CATEGORIA_EVENTO.find((c) => c.nombre.toLowerCase() === categoriaNombre.toLowerCase()) || db.CATEGORIA_EVENTO[0];

    const teId = nextId(db.TIPO_EVENTO);
    db.TIPO_EVENTO.push({
      id: teId,
      nombre,
      inicio_evento: inicioTs,
      final_evento: finalTs,
      cupo_maximo: cupoMaximo,
      descripcion,
      categoria_evento_id: cat?.id || 1,
    });

    const evId = nextId(db.EVENTO);
    db.EVENTO.push({
      id: evId,
      nombre,
      descripcion,
      tipo_evento_id: teId,
      sucursal_id: sucursalId,
    });
    this._saveLocalDb();

    const eventos = await this.listEventos();
    return eventos.find((e) => e.id === evId);
  }

  async consultarAsistenciaPorFecha(fechaIso) {
    if (this.engine === "oracle") {
      return this._withOracle(async (conn) => {
        const evRes = await conn.execute(
          `SELECT e.id, e.nombre
           FROM EVENTO e
           JOIN TIPO_EVENTO te ON e.TIPO_EVENTO_id = te.id
           WHERE TO_CHAR(te.inicio_evento, 'YYYY-MM-DD') = :fecha
           ORDER BY e.id`,
          { fecha: fechaIso }
        );
        const eventos = [];
        for (const ev of evRes.rows) {
          const insRes = await conn.execute(
            `SELECT id, TO_CHAR(fecha_inscripcion, 'YYYY-MM-DD HH24:MI:SS') AS fecha_inscripcion, asistio, evento_id
             FROM INSCRIPCION WHERE EVENTO_id = :ev_id ORDER BY id`,
            { ev_id: ev.ID }
          );
          eventos.push({
            evento_id: ev.ID,
            nombre: ev.NOMBRE,
            total_inscritos: insRes.rows.length,
            inscripciones: insRes.rows.map((i) => ({
              id: i.ID,
              fecha_inscripcion: i.FECHA_INSCRIPCION,
              asistio: i.ASISTIO,
              evento_id: i.EVENTO_ID,
            })),
          });
        }
        return {
          fecha_consultada: fechaIso,
          torneos_encontrados: eventos.length,
          eventos,
        };
      });
    }

    const db = this._localDb;
    const matchingEvents = db.EVENTO.filter((ev) => {
      const te = db.TIPO_EVENTO.find((t) => t.id === ev.tipo_evento_id);
      return te && String(te.inicio_evento).startsWith(fechaIso);
    });
    return {
      fecha_consultada: fechaIso,
      torneos_encontrados: matchingEvents.length,
      eventos: matchingEvents.map((ev) => {
        const inscritos = db.INSCRIPCION.filter((i) => i.evento_id === ev.id);
        return {
          evento_id: ev.id,
          nombre: ev.nombre,
          total_inscritos: inscritos.length,
          inscripciones: inscritos,
        };
      }),
    };
  }

  async crearInscripcion(eventoId, asistio = "N") {
    const flag = asistio === "S" ? "S" : "N";
    if (this.engine === "oracle") {
      return this._withOracle(async (conn) => {
        const evRes = await conn.execute(
          `SELECT e.id, te.cupo_maximo,
                  (SELECT COUNT(*) FROM INSCRIPCION i WHERE i.EVENTO_id = e.id) AS actuales
           FROM EVENTO e
           JOIN TIPO_EVENTO te ON e.TIPO_EVENTO_id = te.id
           WHERE e.id = :id`,
          { id: eventoId }
        );
        if (!evRes.rows.length) throw new SqlBusinessError("El evento no existe.", 404);
        const row = evRes.rows[0];
        if (Number(row.ACTUALES) >= Number(row.CUPO_MAXIMO)) {
          throw new SqlBusinessError("No quedan cupos disponibles para este evento.", 400);
        }

        const ins = await conn.execute(
          `INSERT INTO INSCRIPCION (fecha_inscripcion, asistio, EVENTO_id)
           VALUES (SYSTIMESTAMP, :asistio, :ev)
           RETURNING id INTO :new_id`,
          {
            asistio: flag,
            ev: eventoId,
            new_id: { dir: oracledb.BIND_OUT, type: oracledb.NUMBER },
          }
        );
        await conn.commit();
        return {
          inscripcion_id: ins.outBinds.new_id[0],
          evento_id: eventoId,
          inscritos_actuales: Number(row.ACTUALES) + 1,
        };
      });
    }

    const db = this._localDb;
    const ev = db.EVENTO.find((e) => e.id === eventoId);
    if (!ev) throw new SqlBusinessError("El evento no existe.", 404);
    const te = db.TIPO_EVENTO.find((t) => t.id === ev.tipo_evento_id) || { cupo_maximo: 16 };
    const actuales = db.INSCRIPCION.filter((i) => i.evento_id === eventoId).length;
    if (actuales >= te.cupo_maximo) {
      throw new SqlBusinessError("No quedan cupos disponibles para este evento.", 400);
    }

    const id = nextId(db.INSCRIPCION);
    db.INSCRIPCION.push({
      id,
      fecha_inscripcion: new Date().toISOString().replace("T", " ").slice(0, 19),
      asistio: flag,
      evento_id: eventoId,
    });
    this._saveLocalDb();

    return {
      inscripcion_id: id,
      evento_id: eventoId,
      inscritos_actuales: actuales + 1,
    };
  }

  async eliminarInscripcion(inscripcionId) {
    if (this.engine === "oracle") {
      return this._withOracle(async (conn) => {
        const res = await conn.execute("DELETE FROM INSCRIPCION WHERE id = :id", { id: inscripcionId });
        await conn.commit();
        if (!res.rowsAffected) throw new SqlBusinessError("Inscripción no encontrada.", 404);
        return { eliminado: true, inscripcion_id: inscripcionId };
      });
    }

    const db = this._localDb;
    const idx = db.INSCRIPCION.findIndex((i) => i.id === inscripcionId);
    if (idx === -1) throw new SqlBusinessError("Inscripción no encontrada.", 404);
    db.INSCRIPCION.splice(idx, 1);
    this._saveLocalDb();
    return { eliminado: true, inscripcion_id: inscripcionId };
  }

  async listResenas(tipo = null) {
    if (this.engine === "oracle") {
      return this._withOracle(async (conn) => {
        const res = await conn.execute(`
          SELECT r.id, r.titulo, r.mensaje, tr.nombre AS tipo,
                 c.primer_nombre || ' ' || c.primer_apellido AS autor
          FROM REVIEW r
          JOIN TIPO_REVIEW tr ON r.TIPO_REVIEW_id = tr.id
          JOIN CLIENTE c ON r.CLIENTE_id = c.id
          ORDER BY r.id DESC
        `);
        let rows = res.rows.map((r) => ({
          id: r.ID,
          titulo: r.TITULO,
          mensaje: r.MENSAJE,
          tipo: r.TIPO,
          autor: r.AUTOR,
        }));
        if (tipo && tipo !== "Todas") rows = rows.filter((r) => r.tipo === tipo);
        return rows;
      });
    }

    const db = this._localDb;
    let rows = [...db.REVIEW]
      .sort((a, b) => b.id - a.id)
      .map((r) => {
        const tr = db.TIPO_REVIEW.find((t) => t.id === r.tipo_review_id);
        const cli = db.CLIENTE.find((c) => c.id === r.cliente_id);
        return {
          id: r.id,
          titulo: r.titulo,
          mensaje: r.mensaje,
          tipo: tr?.nombre || "Producto",
          autor: cli ? `${cli.primer_nombre} ${cli.primer_apellido}` : "Cliente Top 7",
        };
      });
    if (tipo && tipo !== "Todas") rows = rows.filter((r) => r.tipo === tipo);
    return rows;
  }

  async crearResena(payload) {
    const autor = String(payload.autor || "").trim();
    const tipo = String(payload.tipo || "Producto").trim();
    const titulo = String(payload.titulo || "").trim();
    const mensaje = String(payload.mensaje || "").trim();

    if (!autor || !titulo || !mensaje) {
      throw new SqlBusinessError("Debe indicar 'autor', 'titulo' y 'mensaje'.");
    }

    if (this.engine === "oracle") {
      return this._withOracle(async (conn) => {
        const trRes = await conn.execute(
          "SELECT id FROM TIPO_REVIEW WHERE UPPER(nombre) = UPPER(:t)",
          { t: tipo }
        );
        const tipoId = trRes.rows[0]?.ID || 1;
        const [first, ...rest] = autor.split(/\s+/);
        const last = rest.join(" ") || "Top 7";

        const cliIns = await conn.execute(
          `INSERT INTO CLIENTE (primer_nombre, primer_apellido, rut)
           VALUES (:fn, :ln, :rut)
           RETURNING id INTO :cli_id`,
          {
            fn: first.slice(0, 30),
            ln: last.slice(0, 30),
            rut: `${String(Date.now()).slice(-8)}-K`,
            cli_id: { dir: oracledb.BIND_OUT, type: oracledb.NUMBER },
          }
        );
        const cliId = cliIns.outBinds.cli_id[0];

        const revIns = await conn.execute(
          `INSERT INTO REVIEW (titulo, mensaje, TIPO_REVIEW_id, CLIENTE_id)
           VALUES (:tit, :msg, :tr, :cli)
           RETURNING id INTO :rev_id`,
          {
            tit: titulo.slice(0, 40),
            msg: mensaje.slice(0, 500),
            tr: tipoId,
            cli: cliId,
            rev_id: { dir: oracledb.BIND_OUT, type: oracledb.NUMBER },
          }
        );
        await conn.commit();
        return {
          id: revIns.outBinds.rev_id[0],
          titulo,
          mensaje,
          tipo,
          autor,
        };
      });
    }

    const db = this._localDb;
    const [first, ...rest] = autor.split(/\s+/);
    const last = rest.join(" ") || "Top 7";
    const cliId = nextId(db.CLIENTE);
    db.CLIENTE.push({
      id: cliId,
      primer_nombre: first,
      segundo_nombre: null,
      primer_apellido: last,
      segundo_apellido: null,
      rut: `${10000000 + cliId}-K`,
      email: null,
      telefono: null,
    });

    const tr = db.TIPO_REVIEW.find((t) => t.nombre.toLowerCase() === tipo.toLowerCase()) || db.TIPO_REVIEW[0];
    const revId = nextId(db.REVIEW);
    db.REVIEW.push({
      id: revId,
      titulo,
      mensaje,
      tipo_review_id: tr?.id || 1,
      cliente_id: cliId,
    });
    this._saveLocalDb();

    return { id: revId, titulo, mensaje, tipo: tr?.nombre || tipo, autor };
  }
}
