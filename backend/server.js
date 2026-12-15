import "dotenv/config";
import cors from "cors";
import express from "express";
import { PORT, WEB_DIR } from "./config.js";
import { MongoBusinessError, MongoRulesStore } from "./mongoStore.js";
import { buildOpenApiSpec } from "./openapi.js";
import { SqlBusinessError, SqlStore } from "./sqlStore.js";

const app = express();
const sqlStore = new SqlStore();
const mongoStore = new MongoRulesStore();

app.use(cors());
app.use(express.json());

const asyncRoute = (handler) => (req, res, next) => {
  Promise.resolve(handler(req, res, next)).catch(next);
};

const SWAGGER_HTML = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Top 7 · Swagger UI (Node.js)</title>
  <link rel="stylesheet" href="https://unpkg.com/swagger-ui-dist@5/swagger-ui.css" />
  <style>
    body { margin: 0; background: #f4f5f7; }
    .top7-banner {
      background: #14161c;
      color: #fff;
      padding: 12px 24px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      font-family: system-ui, -apple-system, sans-serif;
      border-bottom: 3px solid #e85a1b;
    }
    .top7-banner a {
      color: #f8c66b;
      text-decoration: none;
      font-weight: 600;
      border: 1px solid rgba(248, 198, 107, 0.45);
      padding: 6px 12px;
      border-radius: 8px;
    }
  </style>
</head>
<body>
  <div class="top7-banner">
    <div><strong>TOP 7 API · Node.js</strong> — SQL Relacional + MongoDB (Reglas de Torneo)</div>
    <a href="/">← Volver a la tienda</a>
  </div>
  <div id="swagger-ui"></div>
  <script src="https://unpkg.com/swagger-ui-dist@5/swagger-ui-bundle.js"></script>
  <script>
    window.onload = function () {
      window.ui = SwaggerUIBundle({
        url: '/openapi.json',
        dom_id: '#swagger-ui',
        deepLinking: true,
        displayRequestDuration: true,
        presets: [
          SwaggerUIBundle.presets.apis,
          SwaggerUIBundle.SwaggerUIStandalonePreset
        ],
        layout: 'BaseLayout'
      });
    };
  </script>
</body>
</html>`;

// Sistema y documentación
app.get("/api/health", (_req, res) => {
  res.json({
    status: "ok",
    runtime: "nodejs",
    sql: sqlStore.getStatus(),
    mongo_reglas_torneo: mongoStore.getStatus(),
  });
});

app.get("/openapi.json", (_req, res) => {
  res.json(buildOpenApiSpec(PORT));
});

app.get("/docs", (_req, res) => {
  res.type("html").send(SWAGGER_HTML);
});

// --- ZONA SQL ---
app.get(
  "/api/sql/productos",
  asyncRoute(async (req, res) => {
    const sucursalRaw = req.query.sucursal_id;
    const sucursalId = sucursalRaw && /^\d+$/.test(String(sucursalRaw)) ? Number(sucursalRaw) : null;
    const categoria = req.query.categoria ? String(req.query.categoria) : null;
    const q = req.query.q ? String(req.query.q) : null;
    res.json(await sqlStore.listProductos({ sucursalId, categoria, q }));
  })
);

app.get(
  "/api/sql/productos/jugadores/:cantidad",
  asyncRoute(async (req, res) => {
    const cantidad = Number(req.params.cantidad);
    if (Number.isNaN(cantidad)) throw new SqlBusinessError("La cantidad debe ser entera.");
    res.json(await sqlStore.prCantidadDeJugadores(cantidad));
  })
);

app.get(
  "/api/sql/productos/:productoId/resumen-global",
  asyncRoute(async (req, res) => {
    const productoId = Number(req.params.productoId);
    if (Number.isNaN(productoId)) throw new SqlBusinessError("ID de producto inválido.");
    res.json(await sqlStore.getResumenGlobalProducto(productoId));
  })
);

app.get(
  "/api/sql/stock/critico",
  asyncRoute(async (_req, res) => {
    res.json(await sqlStore.prReporteStockCritico());
  })
);

app.get(
  "/api/sql/ventas",
  asyncRoute(async (req, res) => {
    const limit = /^\d+$/.test(String(req.query.limit || "")) ? Number(req.query.limit) : 25;
    res.json(await sqlStore.listVentas(limit));
  })
);

app.post(
  "/api/sql/ventas",
  asyncRoute(async (req, res) => {
    const venta = await sqlStore.crearVenta(req.body || {});
    res.status(201).json(venta);
  })
);

app.get(
  "/api/sql/ventas/historico",
  asyncRoute(async (_req, res) => {
    res.json(await sqlStore.fTotalVentasHistorico());
  })
);

app.get(
  "/api/sql/ventas/empleado-mes",
  asyncRoute(async (req, res) => {
    const empleadoId = Number(req.query.empleado_id);
    const mes = Number(req.query.mes);
    const anio = Number(req.query.anio);
    if ([empleadoId, mes, anio].some((n) => Number.isNaN(n))) {
      throw new SqlBusinessError("Parámetros requeridos: empleado_id, mes, anio (enteros).");
    }
    res.json(await sqlStore.fCalcularTotalVendidoEmpleadoPorMes(empleadoId, mes, anio));
  })
);

app.post(
  "/api/sql/ventas/:ventaId/productos",
  asyncRoute(async (req, res) => {
    const ventaId = Number(req.params.ventaId);
    const productoId = Number(req.body?.producto_id);
    const cantidad = req.body?.cantidad === undefined ? 1 : Number(req.body.cantidad);
    if (Number.isNaN(ventaId) || Number.isNaN(productoId) || Number.isNaN(cantidad)) {
      throw new SqlBusinessError("Debe indicar venta_id, producto_id y cantidad válidos.");
    }
    res.json(await sqlStore.prSumarCompra(ventaId, productoId, cantidad));
  })
);

app.get(
  "/api/sql/auditoria-ventas",
  asyncRoute(async (_req, res) => {
    res.json(await sqlStore.listAuditoriaVentas());
  })
);

app.get(
  "/api/sql/sucursales",
  asyncRoute(async (_req, res) => {
    res.json(await sqlStore.listSucursales());
  })
);

app.get(
  "/api/sql/clientes",
  asyncRoute(async (_req, res) => {
    res.json(await sqlStore.listClientes());
  })
);

app.get(
  "/api/sql/empleados",
  asyncRoute(async (_req, res) => {
    res.json(await sqlStore.listEmpleados());
  })
);

app.get(
  "/api/sql/metodos-pago",
  asyncRoute(async (_req, res) => {
    res.json(await sqlStore.listMetodosPago());
  })
);

app.get(
  "/api/sql/eventos",
  asyncRoute(async (_req, res) => {
    res.json(await sqlStore.listEventos());
  })
);

app.post(
  "/api/sql/eventos",
  asyncRoute(async (req, res) => {
    const created = await sqlStore.crearEvento(req.body || {});
    res.status(201).json(created);
  })
);

app.get(
  "/api/sql/eventos/asistencia",
  asyncRoute(async (req, res) => {
    const fecha = String(req.query.fecha || "2026-09-18");
    res.json(await sqlStore.consultarAsistenciaPorFecha(fecha));
  })
);

app.post(
  "/api/sql/eventos/:eventoId/inscripciones",
  asyncRoute(async (req, res) => {
    const eventoId = Number(req.params.eventoId);
    if (Number.isNaN(eventoId)) throw new SqlBusinessError("ID de evento inválido.");
    const asistio = req.body?.asistio || "N";
    res.status(201).json(await sqlStore.crearInscripcion(eventoId, asistio));
  })
);

app.delete(
  "/api/sql/inscripciones/:inscripcionId",
  asyncRoute(async (req, res) => {
    const inscripcionId = Number(req.params.inscripcionId);
    if (Number.isNaN(inscripcionId)) throw new SqlBusinessError("ID de inscripción inválido.");
    res.json(await sqlStore.eliminarInscripcion(inscripcionId));
  })
);

app.get(
  "/api/sql/resenas",
  asyncRoute(async (req, res) => {
    const tipo = req.query.tipo ? String(req.query.tipo) : null;
    res.json(await sqlStore.listResenas(tipo));
  })
);

app.post(
  "/api/sql/resenas",
  asyncRoute(async (req, res) => {
    res.status(201).json(await sqlStore.crearResena(req.body || {}));
  })
);

// --- ZONA MONGODB (REGLAS DE TORNEO) ---
app.get(
  "/api/mongo/reglas",
  asyncRoute(async (req, res) => {
    const juego = req.query.juego ? String(req.query.juego) : null;
    const expansionPermitida = req.query.expansion_permitida ? String(req.query.expansion_permitida) : null;
    const minJRaw = req.query.min_jugadores_max;
    const minJugadoresMax = minJRaw && /^\d+$/.test(String(minJRaw)) ? Number(minJRaw) : null;
    const soloActivasRaw = req.query.solo_activas;
    const soloActivas =
      soloActivasRaw === undefined || soloActivasRaw === ""
        ? null
        : String(soloActivasRaw).toLowerCase() === "true";

    res.json(
      await mongoStore.findReglas({
        juego,
        expansionPermitida,
        minJugadoresMax,
        soloActivas,
      })
    );
  })
);

app.post(
  "/api/mongo/reglas",
  asyncRoute(async (req, res) => {
    res.status(201).json(await mongoStore.insertOne(req.body || {}));
  })
);

app.post(
  "/api/mongo/reglas/lote",
  asyncRoute(async (req, res) => {
    res.status(201).json(await mongoStore.insertMany(req.body?.documentos));
  })
);

app.delete(
  "/api/mongo/reglas/inactivas",
  asyncRoute(async (_req, res) => {
    res.json(await mongoStore.deleteManyInactive());
  })
);

app.post(
  "/api/mongo/reglas/reset",
  asyncRoute(async (_req, res) => {
    res.json(await mongoStore.resetSeed());
  })
);

app.get(
  "/api/mongo/reglas/:ruleId",
  asyncRoute(async (req, res) => {
    res.json(await mongoStore.findOne(req.params.ruleId));
  })
);

app.put(
  "/api/mongo/reglas/:ruleId",
  asyncRoute(async (req, res) => {
    res.json(await mongoStore.updateOneSet(req.params.ruleId, req.body || {}));
  })
);

app.patch(
  "/api/mongo/reglas/:ruleId/push",
  asyncRoute(async (req, res) => {
    const campo = req.body?.campo || "reglas_personalizadas";
    const valor = req.body?.valor;
    res.json(await mongoStore.updateOnePush(req.params.ruleId, campo, valor));
  })
);

app.delete(
  "/api/mongo/reglas/:ruleId",
  asyncRoute(async (req, res) => {
    res.json(await mongoStore.deleteOne(req.params.ruleId));
  })
);

// Frontend estático
app.use(express.static(WEB_DIR));

// Manejador global de errores
app.use((err, _req, res, _next) => {
  if (err instanceof SqlBusinessError) {
    return res.status(err.statusCode).json({ error: err.message, zona: "SQL" });
  }
  if (err instanceof MongoBusinessError) {
    return res.status(err.statusCode).json({ error: err.message, zona: "MongoDB" });
  }
  console.error(err);
  return res.status(500).json({ error: err.message || "Error interno del servidor" });
});

async function start() {
  await sqlStore.init();
  await mongoStore.init();

  app.listen(PORT, () => {
    console.log(`Top 7 Node.js server corriendo en http://127.0.0.1:${PORT}`);
    console.log(`Swagger UI: http://127.0.0.1:${PORT}/docs`);
    console.log(`SQL motor: ${sqlStore.engine} | MongoDB motor: ${mongoStore.engine}`);
  });
}

start();
