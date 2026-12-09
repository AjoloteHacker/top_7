export function buildOpenApiSpec(port = 3000) {
  return {
    openapi: "3.0.3",
    info: {
      title: "Top 7 API — Node.js (SQL Relacional + MongoDB)",
      version: "2.0.0",
      description:
        "API REST en Node.js + Express para Top 7. Conecta la zona relacional (Oracle Database o respaldo local) y la zona NoSQL (MongoDB reglas_personalizadas o respaldo local).",
    },
    servers: [{ url: `http://127.0.0.1:${port}`, description: "Servidor local Node.js" }],
    tags: [
      { name: "Sistema", description: "Estado de motores SQL y MongoDB" },
      { name: "SQL - Catálogo y Stock", description: "Productos, sucursales y stock" },
      { name: "SQL - Ventas y PL/SQL", description: "Ventas, triggers y funciones/paquetes" },
      { name: "SQL - Eventos y Reseñas", description: "Torneos, inscripciones y reseñas" },
      { name: "MongoDB - Reglas de Torneo", description: "CRUD completo en reglas_personalizadas" },
    ],
    paths: {
      "/api/health": {
        get: { tags: ["Sistema"], summary: "Estado de SQL y MongoDB", responses: { 200: { description: "OK" } } },
      },
      "/api/sql/productos": {
        get: {
          tags: ["SQL - Catálogo y Stock"],
          summary: "Listar productos con stock por sucursal",
          parameters: [
            { name: "sucursal_id", in: "query", schema: { type: "integer" } },
            { name: "categoria", in: "query", schema: { type: "string" } },
            { name: "q", in: "query", schema: { type: "string" } },
          ],
          responses: { 200: { description: "Listado de productos" } },
        },
      },
      "/api/sql/productos/jugadores/{cantidad}": {
        get: {
          tags: ["SQL - Catálogo y Stock"],
          summary: "Equivalente a pr_cantidad_de_jugadores",
          parameters: [{ name: "cantidad", in: "path", required: true, schema: { type: "integer" } }],
          responses: { 200: { description: "Resultado filtrado" } },
        },
      },
      "/api/sql/productos/{producto_id}/resumen-global": {
        get: {
          tags: ["SQL - Catálogo y Stock"],
          summary: "Equivalente a bloque RECORD con SUM(stock_disponible)",
          parameters: [{ name: "producto_id", in: "path", required: true, schema: { type: "integer" } }],
          responses: { 200: { description: "Resumen global" } },
        },
      },
      "/api/sql/stock/critico": {
        get: { tags: ["SQL - Catálogo y Stock"], summary: "Reporte de stock crítico", responses: { 200: { description: "OK" } } },
      },
      "/api/sql/ventas": {
        get: { tags: ["SQL - Ventas y PL/SQL"], summary: "Listar últimas ventas", responses: { 200: { description: "OK" } } },
        post: { tags: ["SQL - Ventas y PL/SQL"], summary: "Registrar venta y descontar stock", responses: { 201: { description: "Venta creada" } } },
      },
      "/api/sql/ventas/{venta_id}/productos": {
        post: {
          tags: ["SQL - Ventas y PL/SQL"],
          summary: "Equivalente a PKG_TOP7_VENTA.PR_SUMAR_COMPRA",
          parameters: [{ name: "venta_id", in: "path", required: true, schema: { type: "integer" } }],
          responses: { 200: { description: "Compra actualizada" } },
        },
      },
      "/api/sql/ventas/historico": {
        get: { tags: ["SQL - Ventas y PL/SQL"], summary: "Total histórico (F_TOTAL_VENTAS_HISTORICO)", responses: { 200: { description: "OK" } } },
      },
      "/api/sql/ventas/empleado-mes": {
        get: {
          tags: ["SQL - Ventas y PL/SQL"],
          summary: "Total vendido por empleado en el mes",
          parameters: [
            { name: "empleado_id", in: "query", required: true, schema: { type: "integer" } },
            { name: "mes", in: "query", required: true, schema: { type: "integer" } },
            { name: "anio", in: "query", required: true, schema: { type: "integer" } },
          ],
          responses: { 200: { description: "OK" } },
        },
      },
      "/api/sql/auditoria-ventas": {
        get: { tags: ["SQL - Ventas y PL/SQL"], summary: "Bitácora de auditoría de ventas", responses: { 200: { description: "OK" } } },
      },
      "/api/sql/sucursales": {
        get: { tags: ["SQL - Catálogo y Stock"], summary: "Listar sucursales y equipo", responses: { 200: { description: "OK" } } },
      },
      "/api/sql/clientes": {
        get: { tags: ["SQL - Catálogo y Stock"], summary: "Listar clientes", responses: { 200: { description: "OK" } } },
      },
      "/api/sql/empleados": {
        get: { tags: ["SQL - Catálogo y Stock"], summary: "Listar empleados", responses: { 200: { description: "OK" } } },
      },
      "/api/sql/metodos-pago": {
        get: { tags: ["SQL - Catálogo y Stock"], summary: "Listar métodos de pago", responses: { 200: { description: "OK" } } },
      },
      "/api/sql/eventos": {
        get: { tags: ["SQL - Eventos y Reseñas"], summary: "Listar eventos y torneos", responses: { 200: { description: "OK" } } },
        post: { tags: ["SQL - Eventos y Reseñas"], summary: "Crear nuevo torneo o evento", responses: { 201: { description: "Evento creado" } } },
      },
      "/api/sql/eventos/asistencia": {
        get: {
          tags: ["SQL - Eventos y Reseñas"],
          summary: "Consultar asistencia por fecha",
          parameters: [{ name: "fecha", in: "query", schema: { type: "string" } }],
          responses: { 200: { description: "OK" } },
        },
      },
      "/api/sql/eventos/{evento_id}/inscripciones": {
        post: {
          tags: ["SQL - Eventos y Reseñas"],
          summary: "Inscribir participante en evento",
          parameters: [{ name: "evento_id", in: "path", required: true, schema: { type: "integer" } }],
          responses: { 201: { description: "Inscripción creada" } },
        },
      },
      "/api/sql/inscripciones/{inscripcion_id}": {
        delete: {
          tags: ["SQL - Eventos y Reseñas"],
          summary: "Cancelar inscripción",
          parameters: [{ name: "inscripcion_id", in: "path", required: true, schema: { type: "integer" } }],
          responses: { 200: { description: "Eliminada" } },
        },
      },
      "/api/sql/resenas": {
        get: { tags: ["SQL - Eventos y Reseñas"], summary: "Listar reseñas", responses: { 200: { description: "OK" } } },
        post: { tags: ["SQL - Eventos y Reseñas"], summary: "Crear reseña", responses: { 201: { description: "Creada" } } },
      },
      "/api/mongo/reglas": {
        get: { tags: ["MongoDB - Reglas de Torneo"], summary: "Buscar reglas (find)", responses: { 200: { description: "OK" } } },
        post: { tags: ["MongoDB - Reglas de Torneo"], summary: "Insertar regla (insertOne)", responses: { 201: { description: "Creada" } } },
      },
      "/api/mongo/reglas/lote": {
        post: { tags: ["MongoDB - Reglas de Torneo"], summary: "Insertar lote (insertMany)", responses: { 201: { description: "Creadas" } } },
      },
      "/api/mongo/reglas/inactivas": {
        delete: { tags: ["MongoDB - Reglas de Torneo"], summary: "Eliminar inactivas (deleteMany)", responses: { 200: { description: "OK" } } },
      },
      "/api/mongo/reglas/reset": {
        post: { tags: ["MongoDB - Reglas de Torneo"], summary: "Restaurar documentos semilla", responses: { 200: { description: "OK" } } },
      },
      "/api/mongo/reglas/{rule_id}": {
        get: {
          tags: ["MongoDB - Reglas de Torneo"],
          summary: "Buscar por _id",
          parameters: [{ name: "rule_id", in: "path", required: true, schema: { type: "string" } }],
          responses: { 200: { description: "OK" } },
        },
        put: {
          tags: ["MongoDB - Reglas de Torneo"],
          summary: "Actualizar atributos ($set)",
          parameters: [{ name: "rule_id", in: "path", required: true, schema: { type: "string" } }],
          responses: { 200: { description: "OK" } },
        },
        delete: {
          tags: ["MongoDB - Reglas de Torneo"],
          summary: "Eliminar por _id (deleteOne)",
          parameters: [{ name: "rule_id", in: "path", required: true, schema: { type: "string" } }],
          responses: { 200: { description: "OK" } },
        },
      },
      "/api/mongo/reglas/{rule_id}/push": {
        patch: {
          tags: ["MongoDB - Reglas de Torneo"],
          summary: "Agregar elemento a arreglo ($push)",
          parameters: [{ name: "rule_id", in: "path", required: true, schema: { type: "string" } }],
          responses: { 200: { description: "OK" } },
        },
      },
    },
  };
}
