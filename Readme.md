# Proyecto Top 7: Plataforma Web, API Swagger, Base de Datos Relacional y MongoDB

Solución integral desarrollada para la tienda comercial **Top 7**, especializada en juegos de mesa, cartas coleccionables (TCG), juegos de rol, rompecabezas y accesorios. El proyecto combina una base de datos relacional en **Oracle Database / SQLite** (operación comercial, inventario multitienda, eventos y reseñas), una colección documental en **MongoDB** (exclusiva para reglas de torneo y partida en tienda), una **API REST documentada con Swagger UI (OpenAPI 3.0)** y una **aplicación web interactiva**.

---

## 1. Arquitectura del Sistema

* **28 Tablas en Tercera Forma Normal (3NF)**: Esquema relacional normalizado organizado en 6 niveles de dependencia estricta para garantizar consistencia referencial absoluta.
* **Control de Concurrencia y Triggers**: Disparador a nivel de fila (`BEFORE INSERT ... FOR EACH ROW`) con bloqueo `FOR UPDATE` para control de stock atómico, y disparador a nivel de sentencia (`AFTER INSERT OR UPDATE`) para auditoría de transacciones.
* **Modularización PL/SQL y Encapsulamiento**: Paquetes `PKG_TOP7_VENTA` (`pkg_ventas.sql`) y `pkg_producto` (`pkg_producto.sql`) con subprogramas públicos y privados, constructor de sesión y funciones de reportería.
* **Procedimientos y Funciones Almacenadas**: Implementaciones con y sin parámetros orientadas al procesamiento de datos e invocables desde SQL y bloques PL/SQL.
* **Base Documental MongoDB (Exclusiva para Reglas de Torneo)**: Colección `reglas_personalizadas` en `top7_db` con operaciones CRUD completas (`find`, `insertOne`, `insertMany`, `$set`, `$push`, `deleteOne`, `deleteMany`) para reglamentos flexibles de torneos y mesas casuales.
* **API REST + Swagger UI**: Servidor ASGI construido con Starlette y Uvicorn que expone endpoints separados para la zona SQL (`/api/sql/*`) y la zona MongoDB (`/api/mongo/*`), con documentación interactiva en `/docs` y especificación en `/openapi.json`.
* **Aplicación Web Multitienda (`web/`)**: Interfaz responsiva conectada en vivo a la API (con respaldo offline para apertura directa en navegador) para consultar stock por sucursal, simular compras con boleta y descuento de stock, inscribirse a eventos, gestionar reglas de torneo y publicar reseñas.
* **Banco de Pruebas Realista**: Simulación operativa multitienda con 3 sucursales chilenas (Top 7 Providencia, Top 7 Viña del Mar y Top 7 Concepción), 12 colaboradores, 20 productos emblemáticos, 10 eventos y 45 ventas transaccionales.

---

## 2. Estructura del Proyecto

```text
top_7/
├── 0 - Creacion usuario desarrollador.sql
├── Datos/
│   └── cursores_top9.sql
├── MongoDB/
│   └── operacionas_crud.mongodb.js        -> Script CRUD MongoDB para reglas_personalizadas
├── Scripts/
│   ├── Tablas/creacion_tablas_top_7.sql   -> DDL de las 28 tablas relacionales
│   ├── pobla/poblar_tablas.sql            -> Carga inicial de datos
│   ├── triggers/Triggers.sql              -> Triggers de stock y auditoría
│   ├── procedimientos/                    -> Procedimiento.sql y ProcedimientoVenta.sql
│   ├── funciones/funcion.sql              -> Funciones almacenadas
│   ├── package/                           -> pkg_ventas.sql y pkg_producto.sql
│   └── cursores/cursores_top7.sql         -> Cursores, RECORD y excepciones
├── backend/
│   ├── app.py                             -> Aplicación Starlette, Swagger UI (/docs) y rutas API
│   ├── config.py                          -> Rutas y variables de conexión opcionales
│   ├── openapi_spec.py                    -> Especificación OpenAPI 3.0.3
│   ├── sql_store.py                       -> Capa SQL (SQLite 3NF + triggers por defecto u Oracle)
│   └── mongo_store.py                     -> Capa MongoDB exclusiva para reglas de torneo
├── web/
│   ├── index.html                         -> Interfaz principal de la tienda
│   ├── styles.css                         -> Hoja de estilos responsiva
│   ├── app.js                             -> Integración con /api/sql/* y /api/mongo/*
│   └── data.js                            -> Respaldo de datos para modo offline
├── run_server.py                          -> Script de inicio del servidor web y API
└── requirements.txt                       -> Dependencias Python (starlette, uvicorn)
```

---

## 3. Ejecución de la Página Web, API y Swagger UI

### Requisitos
* Python 3.10 o superior con `starlette` y `uvicorn` instalados:

```powershell
pip install -r requirements.txt
```

### Iniciar el servidor
Desde la raíz del proyecto (`top_7/`):

```powershell
python run_server.py
```

Una vez iniciado, acceda a las siguientes direcciones en su navegador:
* **Página web Top 7**: `http://127.0.0.1:8000/`
* **Swagger UI (documentación interactiva)**: `http://127.0.0.1:8000/docs`
* **Esquema OpenAPI JSON**: `http://127.0.0.1:8000/openapi.json`
* **Estado del sistema (SQL + MongoDB)**: `http://127.0.0.1:8000/api/health`

### Motores por defecto y conexión externa opcional
* **Zona SQL (`/api/sql/*`)**: De forma predeterminada inicializa automáticamente una base de datos SQLite en `backend/data/top7_sql.db` utilizando el esquema 3NF, los datos de `Scripts/pobla/poblar_tablas.sql` y triggers equivalentes (`tgr_modificar_stock`, `tgr_auditoria_ventas_insert`, `tgr_auditoria_ventas_update`). Opcionalmente admite conexión a Oracle Database configurando las variables de entorno `TOP7_ORACLE_DSN`, `TOP7_ORACLE_USER` y `TOP7_ORACLE_PASSWORD` (requiere `oracledb`).
* **Zona MongoDB (`/api/mongo/*`)**: Dedicada exclusivamente a la colección `reglas_personalizadas`. De forma predeterminada persiste los documentos en `backend/data/reglas_torneo_mongo.json`. Si cuenta con un servidor MongoDB activo y `pymongo` instalado, puede definir `TOP7_MONGO_URI` (y opcionalmente `TOP7_MONGO_DB` y `TOP7_MONGO_COLLECTION`) para operar directamente sobre MongoDB.

---

## 4. Endpoints de la API (Swagger)

### Zona SQL (`/api/sql/*`)
* **Catálogo y Stock**:
  * `GET /api/sql/productos`: Lista productos filtrables por sucursal, categoría o texto.
  * `GET /api/sql/productos/jugadores/{cantidad}`: Equivalente al procedimiento `pr_cantidad_de_jugadores`.
  * `GET /api/sql/productos/{producto_id}/resumen-global`: Equivalente a la consulta `RECORD` con `SUM(stock_disponible)` de `cursores_top7.sql`.
  * `GET /api/sql/stock/critico`: Equivalente a `PR_REPORTE_STOCK_CRITICO` (`stock_disponible <= stock_minimo`).
* **Ventas y Paquete PL/SQL**:
  * `GET /api/sql/ventas`: Lista las últimas boletas registradas.
  * `POST /api/sql/ventas`: Registra `VENTA`, `PAGO` y `N_N_VENTA_PRODUCTO`, activando el descuento atómico de stock mediante trigger.
  * `POST /api/sql/ventas/{venta_id}/productos`: Equivalente a `PKG_TOP7_VENTA.PR_SUMAR_COMPRA`.
  * `GET /api/sql/ventas/historico`: Equivalente a `F_TOTAL_VENTAS_HISTORICO`.
  * `GET /api/sql/ventas/empleado-mes`: Equivalente a `F_CALCULAR_TOTAL_VENDIDO_EMPLEADO_POR_MES`.
  * `GET /api/sql/auditoria-ventas`: Consulta los registros generados por los triggers de auditoría en `VENTA`.
* **Sucursales, Eventos y Reseñas**:
  * `GET /api/sql/sucursales`, `GET /api/sql/clientes`, `GET /api/sql/empleados`, `GET /api/sql/metodos-pago`.
  * `GET /api/sql/eventos` y `GET /api/sql/eventos/asistencia?fecha=YYYY-MM-DD`.
  * `POST /api/sql/eventos/{evento_id}/inscripciones` y `DELETE /api/sql/inscripciones/{inscripcion_id}`.
  * `GET /api/sql/resenas` y `POST /api/sql/resenas`.

### Zona MongoDB (`/api/mongo/*`) — Exclusiva para Reglas de Torneo
* `GET /api/mongo/reglas`: Consulta documentos (`find`) con filtros por `juego`, `expansion_permitida`, `min_jugadores_max` (`$gte`) y `solo_activas`.
* `GET /api/mongo/reglas/{rule_id}`: Obtiene una regla por su `_id`.
* `POST /api/mongo/reglas`: Inserta un documento (`insertOne`).
* `POST /api/mongo/reglas/lote`: Inserta múltiples documentos (`insertMany`).
* `PUT /api/mongo/reglas/{rule_id}`: Modifica atributos existentes (`$set`).
* `PATCH /api/mongo/reglas/{rule_id}/push`: Agrega elementos a un arreglo de reglas (`$push`).
* `DELETE /api/mongo/reglas/{rule_id}`: Elimina un documento por `_id` (`deleteOne`).
* `DELETE /api/mongo/reglas/inactivas`: Elimina todas las reglas con `activo: false` (`deleteMany`).
* `POST /api/mongo/reglas/reset`: Restaura los documentos semilla iniciales.

---

## 5. Orden Estricto de Ejecución de Scripts en Oracle

Para inicializar la base de datos Oracle sin conflictos de dependencias foráneas ni interferencia de disparadores durante la carga de datos, ejecute los scripts en el siguiente orden:

```text
1. 0 - Creacion usuario desarrollador.sql        -> Configura usuario, cuota y privilegios en Oracle.
2. Scripts/Tablas/creacion_tablas_top_7.sql      -> Crea las 28 tablas relacionales con PKs e IDENTITY.
3. Scripts/pobla/poblar_tablas.sql               -> Carga masiva del banco de datos inicial.
4. Scripts/triggers/Triggers.sql                 -> Compila triggers de fila y de sentencia.
5. Scripts/procedimientos/Procedimiento.sql      -> Compila procedimientos (con y sin parámetros).
6. Scripts/procedimientos/ProcedimientoVenta.sql -> Compila el procedimiento PR_SUMAR_COMPRA.
7. Scripts/funciones/funcion.sql                 -> Compila funciones (con y sin parámetros).
8. Scripts/package/pkg_ventas.sql                -> Compila el paquete PKG_TOP7_VENTA (Spec y Body).
9. Scripts/package/pkg_producto.sql              -> Compila el paquete pkg_producto (Spec y Body).
10. Scripts/cursores/cursores_top7.sql           -> Ejecuta pruebas de cursores, RECORD y excepciones.
```

---

## 6. Componentes PL/SQL Principales

### Triggers (Nivel de Fila y Sentencia)
* **Trigger a Nivel de Fila (`tgr_modificar_stock`)**:
  * Evento: `BEFORE INSERT ON N_N_VENTA_PRODUCTO FOR EACH ROW`.
  * Mecanismo: Identifica la sucursal emisora y ejecuta `SELECT ... FOR UPDATE` sobre `STOCK`. Si las existencias son insuficientes, aborta con `RAISE_APPLICATION_ERROR(-20001)`. Descuenta el stock de forma atómica.
* **Trigger a Nivel de Sentencia (`tgr_auditoria_ventas_sentencia`)**:
  * Evento: `AFTER INSERT OR UPDATE ON VENTA` (Statement-level).
  * Mecanismo: Audita lotes masivos de transacciones sin incurrir en error de tabla mutante (`ORA-04091`), emitiendo control global sobre el volumen de boletas emitidas.

### Procedimientos Almacenados (Con y Sin Parámetros)
* **Procedimiento con Parámetros (`pr_cantidad_de_jugadores`)**:
  * Firma: `pr_cantidad_de_jugadores(p_cantidad_buscada IN NUMBER)`.
  * Uso: Cursor explícito parametrizado que filtra títulos por cantidad mínima de participantes.
* **Procedimiento sin Parámetros (`pr_reporte_stock_critico`)**:
  * Firma: `pr_reporte_stock_critico`.
  * Uso: Recorrido masivo de existencias multitienda que alerta sobre productos donde `stock_disponible <= stock_minimo`.
* **Procedimiento de Transacción (`PR_SUMAR_COMPRA`)**:
  * Orquesta la adición de productos a ventas, validando venta, producto, stock y actualizando el total.

### Funciones Almacenadas (Con y Sin Parámetros)
* **Función con Parámetros (`F_CALCULAR_TOTAL_VENDIDO_EMPLEADO_POR_MES`)**:
  * Cruza ventas, sucursales y colaboradores según mes y año, devolviendo el nombre formateado y monto.
* **Función sin Parámetros (`F_TOTAL_VENTAS_HISTORICO`)**:
  * Firma: `F_TOTAL_VENTAS_HISTORICO RETURN NUMBER`.
  * Uso: Retorna la facturación histórica global y puede consumirse directamente en sentencias `SELECT` de SQL.

### Paquete Corporativo `PKG_TOP7_VENTA`
* **Subprogramas Públicos**: Expone en su especificación las funciones de reportería (`F_CALCULAR_TOTAL_VENDIDO_EMPLEADO_POR_MES`, `F_TOTAL_VENTAS_HISTORICO`) y los procedimientos operativos (`PR_SUMAR_COMPRA`, `PR_REPORTE_STOCK_CRITICO`).
* **Subprogramas Privados (Encapsulamiento)**: Funciones y procedimientos auxiliares internos en el cuerpo (`F_OBTENER_PRECIO`, `PR_VALIDAR_STOCK_SUCURSAL`) no accesibles fuera del paquete.
* **Constructor de Sesión**: Bloque de inicialización que se ejecuta al instanciar el paquete en la sesión Oracle.

### Consultas Avanzadas y Estructuras (`cursores_top7.sql`)
1. **Buscador con Registro (RECORD)**: Agregación multitienda `SUM(s.stock_disponible)` con `GROUP BY`.
2. **Cursores Anidados**: Cursor maestro por fecha y cursor interno de asistencia con excepción de negocio `ex_evento_vacio`.

---

## 7. Entregables Adicionales

* **Presentación Ejecutiva**: `Presentacion_Top7_Base_de_Datos.pptx` (15 diapositivas panorámicas 16:9, diseño corporativo sin emojis).
* **Informe Técnico**: `Informe top_7.docx` (Documento estructurado con problemática, diccionario relacional, casos de prueba y justificaciones).
* **Diagrama Relacional**: `modelo_relacional_crop.png` (Exportación en alta resolución desde Oracle SQL Developer Data Modeler).
