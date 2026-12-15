# Proyecto Top 7: Plataforma Web, API Node.js (Oracle + MongoDB) y PL/SQL

Solución integral desarrollada para la tienda comercial **Top 7**, especializada en juegos de mesa, cartas coleccionables (TCG), juegos de rol, rompecabezas y accesorios. El proyecto combina una base de datos relacional en **Oracle Database** (operación comercial, inventario multitienda, eventos y reseñas), una colección documental en **MongoDB** (exclusiva para reglas de torneo y partida en tienda), un **backend en Node.js + Express con Swagger UI** y una **aplicación web interactiva** (`web/`).

---

## 1. Arquitectura del Sistema

* **29 Tablas en Tercera Forma Normal (3NF)**: Esquema relacional normalizado organizado en 6 niveles de dependencia estricta (28 tablas de dominio + `AUDITORIA_VENTAS`), con limpieza idempotente al recrear el esquema y restricciones `UNIQUE` y `CHECK` de integridad de negocio.
* **Control de Concurrencia y Triggers**: Disparador a nivel de fila (`BEFORE INSERT ... FOR EACH ROW`) con bloqueo `FOR UPDATE` para descuento atómico de `:NEW.CANTIDAD`, y disparador a nivel de sentencia (`AFTER INSERT OR UPDATE`) que persiste la auditoría en `AUDITORIA_VENTAS` (con verificación no mutante vía `SAVEPOINT`/`ROLLBACK`).
* **Modularización PL/SQL y Encapsulamiento**: Paquetes `PKG_TOP7_VENTA` (`pkg_ventas.sql`) y `pkg_producto` (`pkg_producto.sql`) con subprogramas públicos (incluyendo salida vía `SYS_REFCURSOR`) y privados, bloque de inicialización de sesión y funciones de reportería y stock global.
* **Procedimientos y Funciones Almacenadas**: Implementaciones con y sin parámetros orientadas al procesamiento de datos e invocables desde SQL y bloques PL/SQL.
* **Tipos Compuestos, Cursores y Excepciones (`cursores_top7.sql`)**: Bloques PL/SQL con `RECORD`, `VARRAY`, cursores explícitos anidados con parámetros, excepciones predefinidas (`NO_DATA_FOUND`, `TOO_MANY_ROWS`, `SUBSCRIPT_OUTSIDE_LIMIT`) y definidas por el usuario (`ex_evento_vacio`).
* **Base Documental MongoDB (Exclusiva para Reglas de Torneo)**: Colección `reglas_personalizadas` en `top7_db` con operaciones CRUD completas (`find`, `insertOne`, `insertMany`, `$set`, `$push`, `deleteOne`, `deleteMany`) para reglamentos flexibles de torneos y mesas casuales.
* **Backend Node.js + Express (`backend/`)**: API REST con drivers oficiales (`oracledb` en modo Thin y `mongodb`), integración directa con `PKG_TOP7_VENTA` y `pkg_producto` en modo Oracle, documentación interactiva Swagger UI en `/docs` y respaldo JSON local automático si algún motor externo no está activo.
* **Aplicación Web Multitienda (`web/`)**: Interfaz responsiva conectada en vivo al backend Node.js (con respaldo offline si se abre por `file://`), buscador por sucursal, carrito con descuento de stock, creación e inscripción de torneos, gestión de reglas y reseñas.

---

## 2. Estructura del Proyecto

```text
top_7/
├── 0 - Creacion usuario desarrollador.sql
├── .env.example                           -> Variables de conexión Oracle y MongoDB
├── Wallet_BOD045XCVVDHU5MZ/               -> Wallet ADB (credenciales; ignorado por git)
├── package.json                           -> Dependencias Node.js (express, cors, oracledb, mongodb, dotenv)
├── MongoDB/
│   └── operacionas_crud.mongodb.js        -> Script CRUD MongoDB para reglas_personalizadas
├── Scripts/
│   ├── Tablas/creacion_tablas_top_7.sql   -> DDL de las 29 tablas relacionales
│   ├── pobla/poblar_tablas.sql            -> Carga inicial de datos
│   ├── triggers/Triggers.sql              -> Triggers de stock y auditoría
│   ├── procedimientos/                    -> Procedimiento.sql y ProcedimientoVenta.sql
│   ├── funciones/funcion.sql              -> Funciones almacenadas
│   ├── package/                           -> pkg_ventas.sql y pkg_producto.sql
│   └── cursores/cursores_top7.sql         -> RECORD, VARRAY, cursores anidados y excepciones
├── backend/
│   ├── config.js                          -> Rutas y variables de entorno
│   ├── sqlStore.js                        -> Capa SQL (OracleDB Thin o respaldo local desde poblar_tablas.sql)
│   ├── mongoStore.js                      -> Capa MongoDB (driver oficial o respaldo JSON local)
│   ├── openapi.js                         -> Especificación OpenAPI 3.0.3
│   └── server.js                          -> Servidor Express, Swagger UI (/docs) y rutas /api/*
├── diseño_actualizado/                    -> Modelo relacional (.dmd, PNG y reporte HTML)
└── web/
    ├── index.html                         -> Interfaz principal de la tienda
    ├── styles.css                         -> Hoja de estilos responsiva
    ├── app.js                             -> Integración con /api/sql/* y /api/mongo/*
    └── data.js                            -> Respaldo de datos para apertura directa (file://)
```

---

## 3. Guía Paso a Paso de Instalación y Puesta en Marcha

### Requisitos
* **Node.js 18+** (con `npm`).
* *(Para motores reales)* **Oracle Database** (local o **Oracle Cloud ADB** con wallet) + SQL Developer o SQL*Plus, y **MongoDB** (local o Atlas). Si no se configuran en `.env`, el backend usa respaldos JSON locales automáticamente.

---

### Opción A: Arranque rápido (respaldo local automático)
Desde la raíz del proyecto (`top_7/`):

```powershell
npm install
npm start
```

Al iniciar por primera vez, el servidor genera automáticamente `backend/data/top7_sql_local.json` (a partir de `Scripts/pobla/poblar_tablas.sql`) y `backend/data/reglas_torneo_mongo.json`.

---

### Opción B: Conectar a Oracle Database y MongoDB reales (Paso a Paso)

#### Paso 1 — Crear usuario, tablas, datos y objetos PL/SQL en Oracle
Desde **Oracle SQL Developer** (o SQL*Plus), ejecuta los scripts **en este orden exacto**:

1. **Conectado como `SYS` / `SYSTEM`:**
   * `0 - Creacion usuario desarrollador.sql` → Crea el usuario `usuario` (contraseña `123456`) con cuota ilimitada y privilegios.
2. **Conectado ya como `usuario` (`123456`):**
   1. `Scripts/Tablas/creacion_tablas_top_7.sql` → Limpia de forma idempotente y crea las 29 tablas relacionales en 3NF con sus restricciones `UNIQUE` y `CHECK`.
   2. `Scripts/pobla/poblar_tablas.sql` → Carga los datos iniciales (3 sucursales, 12 empleados, 20 productos, stock, 10 eventos, 45 ventas y reseñas).
   3. `Scripts/triggers/Triggers.sql` → Compila `tgr_modificar_stock` (fila) y `tgr_auditoria_ventas_sentencia` (sentencia), con prueba segura bajo `SAVEPOINT`/`ROLLBACK`.
   4. `Scripts/procedimientos/Procedimiento.sql` → Compila `pr_cantidad_de_jugadores` y `pr_reporte_stock_critico`.
   5. `Scripts/procedimientos/ProcedimientoVenta.sql` → Compila `PR_SUMAR_COMPRA`.
   6. `Scripts/funciones/funcion.sql` → Compila `F_CALCULAR_TOTAL_VENDIDO_EMPLEADO_POR_MES` y `F_TOTAL_VENTAS_HISTORICO`.
   7. `Scripts/package/pkg_ventas.sql` → Compila el paquete `PKG_TOP7_VENTA` (Spec + Body con miembros públicos/privados y constructor de sesión).
   8. `Scripts/package/pkg_producto.sql` → Compila el paquete `pkg_producto` (Spec + Body con `pr_cantidad_de_jugadores`, `fn_stock_global_producto`, subprogramas privados y constructor de sesión).
   9. `Scripts/cursores/cursores_top7.sql` → Ejecuta bloques de prueba con `RECORD`, `VARRAY`, cursores anidados con parámetros y excepciones.

> **Nota importante:** ejecuta `poblar_tablas.sql` **antes** de `Triggers.sql` para evitar que el trigger de stock interfiera con la carga histórica inicial de ventas.

> **Si usas Oracle Autonomous Database (ADB):** descarga el wallet desde OCI y descomprímelo en `Wallet_BOD045XCVVDHU5MZ/` (esa carpeta está en `.gitignore`). Conéctate como `ADMIN` y ejecuta `ALTER USER <esquema> QUOTA UNLIMITED ON DATA;` y `GRANT CREATE SEQUENCE, CREATE TRIGGER, CREATE PROCEDURE TO <esquema>;` antes de correr los scripts como ese usuario. Sin `CREATE SEQUENCE` las columnas `IDENTITY` fallan con `ORA-01031`.

#### Paso 2 — Preparar MongoDB
* Asegúrate de tener el servicio de MongoDB encendido (por defecto `mongodb://127.0.0.1:27017`).
* **Carga automática (recomendado):** no hace falta insertar nada a mano. Al iniciar `npm start` con `TOP7_MONGO_URI` configurado, si la colección `reglas_personalizadas` en `top7_db` está vacía, `backend/mongoStore.js` carga automáticamente los 5 documentos iniciales.
* **Carga manual / prueba CRUD (opcional):** puedes ejecutar `MongoDB/operacionas_crud.mongodb.js` completo en `mongosh` o MongoDB Compass. El script es idempotente (reinicia la colección al comienzo y realiza las pruebas de `deleteOne` y `deleteMany` sobre documentos temporales, dejando intactas las 5 reglas base).

#### Paso 3 — Configurar el archivo `.env`
En la raíz `top_7/`, crea o ajusta el archivo `.env` tomando como base `.env.example`. Para **Oracle Cloud ADB** usa el alias del `tnsnames.ora` del wallet y las variables `TOP7_ORACLE_WALLET_*` (`TOP7_ORACLE_WALLET_DIR` acepta rutas absolutas o relativas a la raíz); para Oracle local basta con el DSN y las credenciales. Si dejas `TOP7_ORACLE_DSN=` vacío, SQL funcionará con el respaldo JSON local mientras MongoDB se conecta en vivo:

```env
PORT=3000

# Oracle Autonomous Database (wallet mTLS)
TOP7_ORACLE_DSN=bod045xcvvdhu5mz_high
TOP7_ORACLE_USER=top_7
TOP7_ORACLE_PASSWORD=<tu_clave>
TOP7_ORACLE_WALLET_DIR=Wallet_BOD045XCVVDHU5MZ
TOP7_ORACLE_WALLET_PASSWORD=<clave_del_wallet>

# Alternativa local (Oracle XE / Free)
# TOP7_ORACLE_DSN=localhost:1521/XEPDB1
# TOP7_ORACLE_USER=usuario
# TOP7_ORACLE_PASSWORD=123456

TOP7_MONGO_URI=mongodb://127.0.0.1:27017
TOP7_MONGO_DB=top7_db
TOP7_MONGO_COLLECTION=reglas_personalizadas
```

#### Paso 4 — Instalar dependencias, iniciar y verificar
Desde la raíz `top_7/`:

```powershell
npm install
npm start
```

Luego verifica en tu navegador:
* **Estado de conexiones:** `http://127.0.0.1:3000/api/health` → Debe mostrar `"motor": "oracle"` en `sql` y `"motor": "mongodb"` en `mongo_reglas_torneo`.
* **Tienda web Top 7:** `http://127.0.0.1:3000/`
* **Swagger UI (API):** `http://127.0.0.1:3000/docs`
* **Esquema OpenAPI:** `http://127.0.0.1:3000/openapi.json`

> **Nota técnica:** El backend usa `oracledb` en **modo Thin** (no requiere instalar Oracle Instant Client) y el driver oficial `mongodb`. Para ADB, el modo Thin lee el wallet desde `TOP7_ORACLE_WALLET_DIR` (`configDir` + `walletLocation`) y descifra la clave PEM con `TOP7_ORACLE_WALLET_PASSWORD`. Si en algún arranque uno de los motores no responde, la consola mostrará el motivo y usará el respaldo local para no detener la web.

---

## 4. Endpoints de la API (`/api/*`)

* **Zona SQL (`/api/sql/*`):**
  * `GET /api/sql/productos`, `GET /api/sql/productos/jugadores/:cantidad`, `GET /api/sql/productos/:id/resumen-global`, `GET /api/sql/stock/critico`
  * `GET /api/sql/ventas`, `POST /api/sql/ventas`, `POST /api/sql/ventas/:id/productos`, `GET /api/sql/ventas/historico`, `GET /api/sql/ventas/empleado-mes`, `GET /api/sql/auditoria-ventas`
  * `GET /api/sql/sucursales`, `GET /api/sql/clientes`, `GET /api/sql/empleados`, `GET /api/sql/metodos-pago`
  * `GET /api/sql/eventos`, `POST /api/sql/eventos`, `GET /api/sql/eventos/asistencia`, `POST /api/sql/eventos/:id/inscripciones`, `DELETE /api/sql/inscripciones/:id`
  * `GET /api/sql/resenas`, `POST /api/sql/resenas`
* **Zona MongoDB (`/api/mongo/*`):**
  * `GET /api/mongo/reglas`, `GET /api/mongo/reglas/:ruleId`, `POST /api/mongo/reglas`, `POST /api/mongo/reglas/lote`, `PUT /api/mongo/reglas/:ruleId`, `PATCH /api/mongo/reglas/:ruleId/push`, `DELETE /api/mongo/reglas/:ruleId`, `DELETE /api/mongo/reglas/inactivas`, `POST /api/mongo/reglas/reset`
