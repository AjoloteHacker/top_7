from typing import Any


def build_openapi_spec() -> dict[str, Any]:
    return {
        "openapi": "3.0.3",
        "info": {
            "title": "Top 7 API — SQL Relacional + MongoDB Reglas de Torneo",
            "version": "1.0.0",
            "description": (
                "API oficial del proyecto **Top 7**.\n\n"
                "- **Zona SQL (`/api/sql/*`)**: Opera sobre las 28 tablas relacionales (Productos, Stock multitienda, "
                "Sucursales, Empleados, Clientes, Ventas, Triggers de stock y auditoría, Eventos, Inscripciones y Reseñas).\n"
                "- **Zona MongoDB (`/api/mongo/*`)**: Dedicada **exclusivamente a las reglas de torneo y partida en tienda** "
                "(`reglas_personalizadas`: `find`, `insertOne`, `insertMany`, `$set`, `$push`, `deleteOne`, `deleteMany`)."
            ),
        },
        "tags": [
            {"name": "Estado", "description": "Diagnóstico de los motores SQL y MongoDB"},
            {"name": "SQL - Catálogo y Stock", "description": "Consultas y procedimientos de productos, stock crítico y resumen global"},
            {"name": "SQL - Ventas y PL/SQL", "description": "Ventas con trigger de stock, PR_SUMAR_COMPRA y funciones de reportería"},
            {"name": "SQL - Sucursales, Eventos y Reseñas", "description": "Sedes, inscripciones a torneos y reseñas de clientes"},
            {"name": "MongoDB - Reglas de Torneo", "description": "CRUD exclusivo en colección reglas_personalizadas"},
        ],
        "paths": {
            "/api/health": {
                "get": {
                    "tags": ["Estado"],
                    "summary": "Estado general de SQL y MongoDB",
                    "responses": {"200": {"description": "Estado operativo de ambos motores"}},
                }
            },
            "/api/sql/productos": {
                "get": {
                    "tags": ["SQL - Catálogo y Stock"],
                    "summary": "Listar productos con stock por sucursal",
                    "parameters": [
                        {"name": "sucursal_id", "in": "query", "schema": {"type": "integer", "example": 1}},
                        {"name": "categoria", "in": "query", "schema": {"type": "string", "example": "Juegos Estratégicos"}},
                        {"name": "q", "in": "query", "schema": {"type": "string", "example": "Catan"}},
                    ],
                    "responses": {"200": {"description": "Lista de productos"}},
                }
            },
            "/api/sql/productos/jugadores/{cantidad}": {
                "get": {
                    "tags": ["SQL - Catálogo y Stock"],
                    "summary": "Ejecutar procedimiento pr_cantidad_de_jugadores",
                    "parameters": [
                        {"name": "cantidad", "in": "path", "required": True, "schema": {"type": "integer", "example": 3}}
                    ],
                    "responses": {"200": {"description": "Productos cuyo mínimo de jugadores coincide"}},
                }
            },
            "/api/sql/productos/{producto_id}/resumen-global": {
                "get": {
                    "tags": ["SQL - Catálogo y Stock"],
                    "summary": "Resumen multitienda del producto (cursores_top7.sql)",
                    "parameters": [
                        {"name": "producto_id", "in": "path", "required": True, "schema": {"type": "integer", "example": 1}}
                    ],
                    "responses": {"200": {"description": "Stock global y desglose por sucursal"}, "404": {"description": "No encontrado"}},
                }
            },
            "/api/sql/stock/critico": {
                "get": {
                    "tags": ["SQL - Catálogo y Stock"],
                    "summary": "Reporte de stock crítico (PR_REPORTE_STOCK_CRITICO)",
                    "responses": {"200": {"description": "Productos con stock_disponible <= stock_minimo"}},
                }
            },
            "/api/sql/ventas": {
                "get": {
                    "tags": ["SQL - Ventas y PL/SQL"],
                    "summary": "Listar últimas ventas registradas",
                    "parameters": [
                        {"name": "limit", "in": "query", "schema": {"type": "integer", "default": 25}}
                    ],
                    "responses": {"200": {"description": "Listado de boletas"}},
                },
                "post": {
                    "tags": ["SQL - Ventas y PL/SQL"],
                    "summary": "Registrar una venta nueva (dispara trigger tgr_modificar_stock)",
                    "requestBody": {
                        "required": True,
                        "content": {
                            "application/json": {
                                "schema": {
                                    "type": "object",
                                    "required": ["sucursal_id", "items"],
                                    "properties": {
                                        "sucursal_id": {"type": "integer", "example": 1},
                                        "cliente_id": {"type": "integer", "example": 1},
                                        "metodo_pago_id": {"type": "integer", "example": 5},
                                        "empleado_id": {"type": "integer", "example": 2},
                                        "items": {
                                            "type": "array",
                                            "items": {
                                                "type": "object",
                                                "properties": {
                                                    "producto_id": {"type": "integer", "example": 1},
                                                    "cantidad": {"type": "integer", "example": 1},
                                                },
                                            },
                                        },
                                    },
                                }
                            }
                        },
                    },
                    "responses": {"201": {"description": "Boleta generada y stock descontado"}, "400": {"description": "Stock insuficiente o datos inválidos"}},
                },
            },
            "/api/sql/ventas/{venta_id}/productos": {
                "post": {
                    "tags": ["SQL - Ventas y PL/SQL"],
                    "summary": "Ejecutar procedimiento PR_SUMAR_COMPRA",
                    "parameters": [
                        {"name": "venta_id", "in": "path", "required": True, "schema": {"type": "integer", "example": 3}}
                    ],
                    "requestBody": {
                        "required": True,
                        "content": {
                            "application/json": {
                                "schema": {
                                    "type": "object",
                                    "required": ["producto_id"],
                                    "properties": {"producto_id": {"type": "integer", "example": 16}},
                                }
                            }
                        },
                    },
                    "responses": {"200": {"description": "Producto agregado y total actualizado"}, "409": {"description": "Producto duplicado en la venta"}},
                }
            },
            "/api/sql/ventas/historico": {
                "get": {
                    "tags": ["SQL - Ventas y PL/SQL"],
                    "summary": "Ejecutar función F_TOTAL_VENTAS_HISTORICO",
                    "responses": {"200": {"description": "Recaudación histórica global e IVA estimado"}},
                }
            },
            "/api/sql/ventas/empleado-mes": {
                "get": {
                    "tags": ["SQL - Ventas y PL/SQL"],
                    "summary": "Ejecutar función F_CALCULAR_TOTAL_VENDIDO_EMPLEADO_POR_MES",
                    "parameters": [
                        {"name": "empleado_id", "in": "query", "required": True, "schema": {"type": "integer", "example": 2}},
                        {"name": "mes", "in": "query", "required": True, "schema": {"type": "integer", "example": 7}},
                        {"name": "anio", "in": "query", "required": True, "schema": {"type": "integer", "example": 2026}},
                    ],
                    "responses": {"200": {"description": "Total vendido por empleado en el período"}},
                }
            },
            "/api/sql/auditoria-ventas": {
                "get": {
                    "tags": ["SQL - Ventas y PL/SQL"],
                    "summary": "Ver bitácora del trigger de sentencia en VENTA",
                    "responses": {"200": {"description": "Registros de auditoría"}},
                }
            },
            "/api/sql/sucursales": {
                "get": {
                    "tags": ["SQL - Sucursales, Eventos y Reseñas"],
                    "summary": "Listar sucursales, dirección y equipo en sala",
                    "responses": {"200": {"description": "Sucursales"}},
                }
            },
            "/api/sql/clientes": {
                "get": {
                    "tags": ["SQL - Sucursales, Eventos y Reseñas"],
                    "summary": "Listar clientes registrados",
                    "responses": {"200": {"description": "Clientes"}},
                }
            },
            "/api/sql/empleados": {
                "get": {
                    "tags": ["SQL - Sucursales, Eventos y Reseñas"],
                    "summary": "Listar empleados por sucursal",
                    "responses": {"200": {"description": "Empleados"}},
                }
            },
            "/api/sql/metodos-pago": {
                "get": {
                    "tags": ["SQL - Sucursales, Eventos y Reseñas"],
                    "summary": "Listar métodos de pago",
                    "responses": {"200": {"description": "Métodos de pago"}},
                }
            },
            "/api/sql/eventos": {
                "get": {
                    "tags": ["SQL - Sucursales, Eventos y Reseñas"],
                    "summary": "Listar eventos y cupos disponibles",
                    "responses": {"200": {"description": "Eventos"}},
                }
            },
            "/api/sql/eventos/asistencia": {
                "get": {
                    "tags": ["SQL - Sucursales, Eventos y Reseñas"],
                    "summary": "Control de asistencia por fecha (cursores anidados)",
                    "parameters": [
                        {"name": "fecha", "in": "query", "required": True, "schema": {"type": "string", "example": "2026-09-18"}}
                    ],
                    "responses": {"200": {"description": "Eventos y listado de inscripciones"}},
                }
            },
            "/api/sql/eventos/{evento_id}/inscripciones": {
                "post": {
                    "tags": ["SQL - Sucursales, Eventos y Reseñas"],
                    "summary": "Inscribirse en un evento SQL",
                    "parameters": [
                        {"name": "evento_id", "in": "path", "required": True, "schema": {"type": "integer", "example": 1}}
                    ],
                    "requestBody": {
                        "content": {
                            "application/json": {
                                "schema": {
                                    "type": "object",
                                    "properties": {"asistio": {"type": "string", "enum": ["S", "N"], "default": "N"}},
                                }
                            }
                        }
                    },
                    "responses": {"201": {"description": "Inscripción registrada"}, "409": {"description": "Sin cupos"}},
                }
            },
            "/api/sql/inscripciones/{inscripcion_id}": {
                "delete": {
                    "tags": ["SQL - Sucursales, Eventos y Reseñas"],
                    "summary": "Cancelar/eliminar una inscripción por ID",
                    "parameters": [
                        {"name": "inscripcion_id", "in": "path", "required": True, "schema": {"type": "integer"}}
                    ],
                    "responses": {"200": {"description": "Inscripción eliminada"}},
                }
            },
            "/api/sql/resenas": {
                "get": {
                    "tags": ["SQL - Sucursales, Eventos y Reseñas"],
                    "summary": "Listar reseñas de clientes",
                    "parameters": [
                        {"name": "tipo", "in": "query", "schema": {"type": "string", "example": "Producto"}}
                    ],
                    "responses": {"200": {"description": "Reseñas"}},
                },
                "post": {
                    "tags": ["SQL - Sucursales, Eventos y Reseñas"],
                    "summary": "Publicar una reseña en la tabla REVIEW",
                    "requestBody": {
                        "required": True,
                        "content": {
                            "application/json": {
                                "schema": {
                                    "type": "object",
                                    "required": ["autor", "mensaje"],
                                    "properties": {
                                        "autor": {"type": "string", "example": "Sofía Quezada"},
                                        "tipo": {"type": "string", "example": "Producto"},
                                        "titulo": {"type": "string", "example": "Gran catálogo"},
                                        "mensaje": {"type": "string", "example": "Excelente atención en Providencia."},
                                    },
                                }
                            }
                        },
                    },
                    "responses": {"201": {"description": "Reseña creada"}},
                },
            },
            "/api/mongo/reglas": {
                "get": {
                    "tags": ["MongoDB - Reglas de Torneo"],
                    "summary": "READ (find): Listar y filtrar reglas de torneo",
                    "parameters": [
                        {"name": "juego", "in": "query", "schema": {"type": "string", "example": "Pokémon TCG"}},
                        {"name": "expansion_permitida", "in": "query", "schema": {"type": "string", "example": "Obsidian Flames"}},
                        {"name": "min_jugadores_max", "in": "query", "schema": {"type": "integer", "example": 4}},
                        {"name": "solo_activas", "in": "query", "schema": {"type": "boolean"}},
                    ],
                    "responses": {"200": {"description": "Documentos de reglas_personalizadas"}},
                },
                "post": {
                    "tags": ["MongoDB - Reglas de Torneo"],
                    "summary": "CREATE (insertOne): Insertar una regla de torneo",
                    "requestBody": {
                        "required": True,
                        "content": {
                            "application/json": {
                                "schema": {
                                    "type": "object",
                                    "required": ["juego"],
                                    "properties": {
                                        "_id": {"type": "string", "example": "regla_torneo_magic_01"},
                                        "juego": {"type": "string", "example": "Magic: The Gathering"},
                                        "categoria": {"type": "string", "example": "TCG"},
                                        "tipo_evento": {"type": "string", "example": "Draft de Viernes"},
                                        "jugadores": {
                                            "type": "object",
                                            "properties": {
                                                "minimo": {"type": "integer", "example": 2},
                                                "maximo": {"type": "integer", "example": 8},
                                            },
                                        },
                                        "reglas_personalizadas": {
                                            "type": "array",
                                            "items": {"type": "string"},
                                            "example": ["3 sobres por jugador", "Mazo mínimo de 40 cartas"],
                                        },
                                        "activo": {"type": "boolean", "default": True},
                                    },
                                }
                            }
                        },
                    },
                    "responses": {"201": {"description": "Documento insertado"}, "409": {"description": "_id duplicado"}},
                },
            },
            "/api/mongo/reglas/lote": {
                "post": {
                    "tags": ["MongoDB - Reglas de Torneo"],
                    "summary": "CREATE (insertMany): Insertar múltiples reglas",
                    "requestBody": {
                        "required": True,
                        "content": {
                            "application/json": {
                                "schema": {
                                    "type": "object",
                                    "required": ["documentos"],
                                    "properties": {
                                        "documentos": {
                                            "type": "array",
                                            "items": {"type": "object"},
                                            "example": [
                                                {
                                                    "_id": "regla_demo_1",
                                                    "juego": "Exploding Kittens",
                                                    "tipo_evento": "Partida Rápida",
                                                    "jugadores": {"minimo": 2, "maximo": 5},
                                                    "reglas_personalizadas": ["Sin cartas de ataque en el primer turno"],
                                                    "activo": True,
                                                }
                                            ],
                                        }
                                    },
                                }
                            }
                        },
                    },
                    "responses": {"201": {"description": "Documentos insertados"}},
                }
            },
            "/api/mongo/reglas/inactivas": {
                "delete": {
                    "tags": ["MongoDB - Reglas de Torneo"],
                    "summary": "DELETE (deleteMany): Eliminar todas las reglas con activo=false",
                    "responses": {"200": {"description": "Cantidad de documentos eliminados"}},
                }
            },
            "/api/mongo/reglas/reset": {
                "post": {
                    "tags": ["MongoDB - Reglas de Torneo"],
                    "summary": "Restaurar documentos iniciales de MongoDB",
                    "responses": {"200": {"description": "Colección restaurada"}},
                }
            },
            "/api/mongo/reglas/{rule_id}": {
                "get": {
                    "tags": ["MongoDB - Reglas de Torneo"],
                    "summary": "READ (findOne): Obtener una regla por _id",
                    "parameters": [
                        {"name": "rule_id", "in": "path", "required": True, "schema": {"type": "string", "example": "regla_torneo_catan_01"}}
                    ],
                    "responses": {"200": {"description": "Documento encontrado"}, "404": {"description": "No encontrado"}},
                },
                "put": {
                    "tags": ["MongoDB - Reglas de Torneo"],
                    "summary": "UPDATE ($set): Modificar atributos de una regla",
                    "parameters": [
                        {"name": "rule_id", "in": "path", "required": True, "schema": {"type": "string", "example": "regla_torneo_catan_01"}}
                    ],
                    "requestBody": {
                        "required": True,
                        "content": {
                            "application/json": {
                                "schema": {
                                    "type": "object",
                                    "example": {
                                        "puntos_victoria_para_ganar": 12,
                                        "tiempo_maximo_turno_segundos": 120,
                                        "activo": True,
                                    },
                                }
                            }
                        },
                    },
                    "responses": {"200": {"description": "Documento actualizado"}},
                },
                "delete": {
                    "tags": ["MongoDB - Reglas de Torneo"],
                    "summary": "DELETE (deleteOne): Eliminar una regla por _id",
                    "parameters": [
                        {"name": "rule_id", "in": "path", "required": True, "schema": {"type": "string"}}
                    ],
                    "responses": {"200": {"description": "Documento eliminado"}},
                },
            },
            "/api/mongo/reglas/{rule_id}/push": {
                "patch": {
                    "tags": ["MongoDB - Reglas de Torneo"],
                    "summary": "UPDATE ($push): Agregar elemento a un arreglo de la regla",
                    "parameters": [
                        {"name": "rule_id", "in": "path", "required": True, "schema": {"type": "string", "example": "regla_casual_uno_01"}}
                    ],
                    "requestBody": {
                        "required": True,
                        "content": {
                            "application/json": {
                                "schema": {
                                    "type": "object",
                                    "required": ["valor"],
                                    "properties": {
                                        "campo": {"type": "string", "default": "reglas_personalizadas"},
                                        "valor": {"type": "string", "example": "No se puede ganar con carta +4"},
                                    },
                                }
                            }
                        },
                    },
                    "responses": {"200": {"description": "Regla agregada al arreglo"}},
                }
            },
        },
    }
