import json
from typing import Any

from starlette.applications import Starlette
from starlette.middleware import Middleware
from starlette.middleware.cors import CORSMiddleware
from starlette.requests import Request
from starlette.responses import HTMLResponse, JSONResponse
from starlette.routing import Mount, Route
from starlette.staticfiles import StaticFiles

from backend.config import WEB_DIR
from backend.mongo_store import MongoBusinessError, MongoRulesStore
from backend.openapi_spec import build_openapi_spec
from backend.sql_store import SqlBusinessError, SqlStore

sql_store = SqlStore()
mongo_store = MongoRulesStore()

SWAGGER_HTML = """<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Top 7 · Swagger UI</title>
  <link rel="stylesheet" href="https://unpkg.com/swagger-ui-dist@5/swagger-ui.css" />
  <style>
    body { margin: 0; background: #faf7f2; }
    .top7-banner {
      background: #131722;
      color: #fff;
      padding: 12px 24px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      font-family: system-ui, -apple-system, sans-serif;
      border-bottom: 3px solid #d94436;
    }
    .top7-banner a {
      color: #f8c66b;
      text-decoration: none;
      font-weight: 600;
      border: 1px solid rgba(248, 198, 107, 0.45);
      padding: 6px 12px;
      border-radius: 8px;
    }
    .top7-banner a:hover { background: rgba(248, 198, 107, 0.14); }
  </style>
</head>
<body>
  <div class="top7-banner">
    <div><strong>TOP 7 API · Swagger UI</strong> — SQL Relacional (Tienda/Ventas/Eventos) + MongoDB (Reglas de Torneo)</div>
    <a href="/">← Volver a la página web</a>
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
</html>
"""


async def read_json_body(request: Request) -> dict[str, Any]:
    raw = await request.body()
    if not raw:
        return {}
    try:
        data = json.loads(raw.decode("utf-8"))
        if not isinstance(data, dict):
            raise ValueError("El cuerpo JSON debe ser un objeto.")
        return data
    except Exception as exc:
        raise SqlBusinessError(f"JSON inválido: {exc}", status_code=400) from exc


async def handle_health(_request: Request) -> JSONResponse:
    return JSONResponse(
        {
            "status": "ok",
            "sql": sql_store.get_status(),
            "mongo_reglas_torneo": mongo_store.get_status(),
        }
    )


async def handle_openapi(_request: Request) -> JSONResponse:
    return JSONResponse(build_openapi_spec())


async def handle_swagger_docs(_request: Request) -> HTMLResponse:
    return HTMLResponse(SWAGGER_HTML)


# --- ZONA SQL ---
async def sql_list_productos(request: Request) -> JSONResponse:
    sucursal_param = request.query_params.get("sucursal_id")
    sucursal_id = int(sucursal_param) if sucursal_param and sucursal_param.isdigit() else None
    categoria = request.query_params.get("categoria")
    q = request.query_params.get("q")
    return JSONResponse(sql_store.list_productos(sucursal_id=sucursal_id, categoria=categoria, q=q))


async def sql_productos_jugadores(request: Request) -> JSONResponse:
    cantidad = int(request.path_params["cantidad"])
    return JSONResponse(sql_store.pr_cantidad_de_jugadores(cantidad))


async def sql_producto_resumen_global(request: Request) -> JSONResponse:
    producto_id = int(request.path_params["producto_id"])
    return JSONResponse(sql_store.get_resumen_global_producto(producto_id))


async def sql_stock_critico(_request: Request) -> JSONResponse:
    return JSONResponse(sql_store.pr_reporte_stock_critico())


async def sql_list_ventas(request: Request) -> JSONResponse:
    limit_raw = request.query_params.get("limit", "25")
    limit = int(limit_raw) if limit_raw.isdigit() else 25
    return JSONResponse(sql_store.list_ventas(limit=limit))


async def sql_crear_venta(request: Request) -> JSONResponse:
    body = await read_json_body(request)
    venta = sql_store.crear_venta(body)
    return JSONResponse(venta, status_code=201)


async def sql_sumar_compra(request: Request) -> JSONResponse:
    venta_id = int(request.path_params["venta_id"])
    body = await read_json_body(request)
    if "producto_id" not in body:
        raise SqlBusinessError("Debe indicar 'producto_id'.")
    res = sql_store.pr_sumar_compra(venta_id=venta_id, producto_id=int(body["producto_id"]))
    return JSONResponse(res)


async def sql_ventas_historico(_request: Request) -> JSONResponse:
    return JSONResponse(sql_store.f_total_ventas_historico())


async def sql_ventas_empleado_mes(request: Request) -> JSONResponse:
    try:
        empleado_id = int(request.query_params["empleado_id"])
        mes = int(request.query_params["mes"])
        anio = int(request.query_params["anio"])
    except (KeyError, ValueError) as exc:
        raise SqlBusinessError("Parámetros requeridos: empleado_id, mes, anio (enteros).") from exc
    return JSONResponse(sql_store.f_calcular_total_vendido_empleado_por_mes(empleado_id, mes, anio))


async def sql_auditoria_ventas(_request: Request) -> JSONResponse:
    return JSONResponse(sql_store.list_auditoria_ventas())


async def sql_list_sucursales(_request: Request) -> JSONResponse:
    return JSONResponse(sql_store.list_sucursales())


async def sql_list_clientes(_request: Request) -> JSONResponse:
    return JSONResponse(sql_store.list_clientes())


async def sql_list_empleados(_request: Request) -> JSONResponse:
    return JSONResponse(sql_store.list_empleados())


async def sql_list_metodos_pago(_request: Request) -> JSONResponse:
    return JSONResponse(sql_store.list_metodos_pago())


async def sql_list_eventos(_request: Request) -> JSONResponse:
    return JSONResponse(sql_store.list_eventos())


async def sql_eventos_asistencia(request: Request) -> JSONResponse:
    fecha = request.query_params.get("fecha", "2026-09-18")
    return JSONResponse(sql_store.consultar_asistencia_por_fecha(fecha))


async def sql_crear_inscripcion(request: Request) -> JSONResponse:
    evento_id = int(request.path_params["evento_id"])
    body = await read_json_body(request)
    asistio = body.get("asistio", "N")
    res = sql_store.crear_inscripcion(evento_id=evento_id, asistio=asistio)
    return JSONResponse(res, status_code=201)


async def sql_eliminar_inscripcion(request: Request) -> JSONResponse:
    inscripcion_id = int(request.path_params["inscripcion_id"])
    return JSONResponse(sql_store.eliminar_inscripcion(inscripcion_id))


async def sql_list_resenas(request: Request) -> JSONResponse:
    tipo = request.query_params.get("tipo")
    return JSONResponse(sql_store.list_resenas(tipo=tipo))


async def sql_crear_resena(request: Request) -> JSONResponse:
    body = await read_json_body(request)
    return JSONResponse(sql_store.crear_resena(body), status_code=201)


# --- ZONA MONGODB (SOLO REGLAS DE TORNEO) ---
async def mongo_find_reglas(request: Request) -> JSONResponse:
    juego = request.query_params.get("juego")
    expansion = request.query_params.get("expansion_permitida")
    min_j_raw = request.query_params.get("min_jugadores_max")
    min_j = int(min_j_raw) if min_j_raw and min_j_raw.isdigit() else None

    solo_activas_raw = request.query_params.get("solo_activas")
    solo_activas = None
    if solo_activas_raw is not None and solo_activas_raw != "":
        solo_activas = solo_activas_raw.lower() == "true"

    return JSONResponse(
        mongo_store.find_reglas(
            juego=juego,
            expansion_permitida=expansion,
            min_jugadores_max=min_j,
            solo_activas=solo_activas,
        )
    )


async def mongo_find_one(request: Request) -> JSONResponse:
    rule_id = request.path_params["rule_id"]
    return JSONResponse(mongo_store.find_one(rule_id))


async def mongo_insert_one(request: Request) -> JSONResponse:
    body = await read_json_body(request)
    if not body.get("juego") and not body.get("Descripcion"):
        raise MongoBusinessError("Debe indicar al menos 'juego' o 'Descripcion'.")
    created = mongo_store.insert_one(body)
    return JSONResponse(created, status_code=201)


async def mongo_insert_many(request: Request) -> JSONResponse:
    body = await read_json_body(request)
    docs = body.get("documentos")
    if not isinstance(docs, list):
        raise MongoBusinessError("Debe enviar una lista en 'documentos'.")
    res = mongo_store.insert_many(docs)
    return JSONResponse(res, status_code=201)


async def mongo_update_set(request: Request) -> JSONResponse:
    rule_id = request.path_params["rule_id"]
    body = await read_json_body(request)
    return JSONResponse(mongo_store.update_one_set(rule_id, body))


async def mongo_update_push(request: Request) -> JSONResponse:
    rule_id = request.path_params["rule_id"]
    body = await read_json_body(request)
    campo = body.get("campo", "reglas_personalizadas")
    valor = body.get("valor")
    return JSONResponse(mongo_store.update_one_push(rule_id, campo, valor))


async def mongo_delete_one(request: Request) -> JSONResponse:
    rule_id = request.path_params["rule_id"]
    return JSONResponse(mongo_store.delete_one(rule_id))


async def mongo_delete_inactive(_request: Request) -> JSONResponse:
    return JSONResponse(mongo_store.delete_many_inactive())


async def mongo_reset_seed(_request: Request) -> JSONResponse:
    return JSONResponse(mongo_store.reset_seed())


# Manejadores de errores de negocio
async def handle_sql_error(_request: Request, exc: SqlBusinessError) -> JSONResponse:
    return JSONResponse({"error": exc.message, "zona": "SQL"}, status_code=exc.status_code)


async def handle_mongo_error(_request: Request, exc: MongoBusinessError) -> JSONResponse:
    return JSONResponse({"error": exc.message, "zona": "MongoDB"}, status_code=exc.status_code)


routes = [
    Route("/api/health", handle_health, methods=["GET"]),
    Route("/openapi.json", handle_openapi, methods=["GET"]),
    Route("/docs", handle_swagger_docs, methods=["GET"]),
    # SQL
    Route("/api/sql/productos", sql_list_productos, methods=["GET"]),
    Route("/api/sql/productos/jugadores/{cantidad:int}", sql_productos_jugadores, methods=["GET"]),
    Route("/api/sql/productos/{producto_id:int}/resumen-global", sql_producto_resumen_global, methods=["GET"]),
    Route("/api/sql/stock/critico", sql_stock_critico, methods=["GET"]),
    Route("/api/sql/ventas", sql_list_ventas, methods=["GET"]),
    Route("/api/sql/ventas", sql_crear_venta, methods=["POST"]),
    Route("/api/sql/ventas/historico", sql_ventas_historico, methods=["GET"]),
    Route("/api/sql/ventas/empleado-mes", sql_ventas_empleado_mes, methods=["GET"]),
    Route("/api/sql/ventas/{venta_id:int}/productos", sql_sumar_compra, methods=["POST"]),
    Route("/api/sql/auditoria-ventas", sql_auditoria_ventas, methods=["GET"]),
    Route("/api/sql/sucursales", sql_list_sucursales, methods=["GET"]),
    Route("/api/sql/clientes", sql_list_clientes, methods=["GET"]),
    Route("/api/sql/empleados", sql_list_empleados, methods=["GET"]),
    Route("/api/sql/metodos-pago", sql_list_metodos_pago, methods=["GET"]),
    Route("/api/sql/eventos", sql_list_eventos, methods=["GET"]),
    Route("/api/sql/eventos/asistencia", sql_eventos_asistencia, methods=["GET"]),
    Route("/api/sql/eventos/{evento_id:int}/inscripciones", sql_crear_inscripcion, methods=["POST"]),
    Route("/api/sql/inscripciones/{inscripcion_id:int}", sql_eliminar_inscripcion, methods=["DELETE"]),
    Route("/api/sql/resenas", sql_list_resenas, methods=["GET"]),
    Route("/api/sql/resenas", sql_crear_resena, methods=["POST"]),
    # MongoDB (solo reglas de torneo)
    Route("/api/mongo/reglas", mongo_find_reglas, methods=["GET"]),
    Route("/api/mongo/reglas", mongo_insert_one, methods=["POST"]),
    Route("/api/mongo/reglas/lote", mongo_insert_many, methods=["POST"]),
    Route("/api/mongo/reglas/inactivas", mongo_delete_inactive, methods=["DELETE"]),
    Route("/api/mongo/reglas/reset", mongo_reset_seed, methods=["POST"]),
    Route("/api/mongo/reglas/{rule_id}", mongo_find_one, methods=["GET"]),
    Route("/api/mongo/reglas/{rule_id}", mongo_update_set, methods=["PUT"]),
    Route("/api/mongo/reglas/{rule_id}/push", mongo_update_push, methods=["PATCH"]),
    Route("/api/mongo/reglas/{rule_id}", mongo_delete_one, methods=["DELETE"]),
    # Frontend estático
    Mount("/", app=StaticFiles(directory=str(WEB_DIR), html=True), name="web"),
]

app = Starlette(
    routes=routes,
    middleware=[
        Middleware(
            CORSMiddleware,
            allow_origins=["*"],
            allow_methods=["*"],
            allow_headers=["*"],
        )
    ],
    exception_handlers={
        SqlBusinessError: handle_sql_error,
        MongoBusinessError: handle_mongo_error,
    },
)
