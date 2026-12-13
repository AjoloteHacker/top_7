# Checklist de Pendientes — Proyecto Top 7 (BDY1103)

Documento de seguimiento para revisar qué ya está listo y qué falta por completar o validar antes de la entrega final y la defensa *(omitiendo la parte del informe escrito)*.

---

## 1. Estado actual (ya resuelto)

* **Esquema relacional y DDL (`Scripts/Tablas/creacion_tablas_top_7.sql`)**: 28 tablas en 3NF, limpieza idempotente al inicio y restricciones `UNIQUE` / `CHECK`.
* **Datos semilla (`Scripts/pobla/poblar_tablas.sql`) y respaldo local (`backend/data/top7_sql_local.json`)**: corregidas las 3 ventas donde el empleado no correspondía a la sucursal y eliminados los registros sucios de prueba.
* **Objetos PL/SQL**:
  * `Scripts/cursores/cursores_top7.sql`: `RECORD`, `VARRAY`, cursores explícitos anidados con parámetros, excepciones predefinidas y `ex_evento_vacio`.
  * `Scripts/procedimientos/`: `pr_cantidad_de_jugadores`, `pr_reporte_stock_critico` y `PR_SUMAR_COMPRA`.
  * `Scripts/funciones/funcion.sql`: `F_CALCULAR_TOTAL_VENDIDO_EMPLEADO_POR_MES` corregida (filtra por `V.EMPLEADO_ID`) y `F_TOTAL_VENTAS_HISTORICO`.
  * `Scripts/package/`: `PKG_TOP7_VENTA` y `pkg_producto` ambos con miembros públicos, subprogramas privados y bloque constructor de sesión.
  * `Scripts/triggers/Triggers.sql`: trigger de fila (`tgr_modificar_stock`) y de sentencia (`tgr_auditoria_ventas_sentencia`) con prueba segura vía `SAVEPOINT`/`ROLLBACK`.
* **MongoDB (`MongoDB/operacionas_crud.mongodb.js`)**: script idempotente con las 5 reglas base; la colección `top7_db.reglas_personalizadas` se valida en el PC del compañero. En este equipo el backend usa `mongo-json-store` como respaldo local.
* **Backend (`backend/sqlStore.js`)**: conectado a `PKG_TOP7_VENTA` y `pkg_producto` en modo Oracle, con validaciones consistentes (`crearEvento`, `crearResena`, `stockMinimo`).

---

## 2. Cambios y pruebas pendientes (por prioridad)

### Prioridad Crítica — Levantar y validar Oracle Database en vivo
> **✅ Completado el 12-12-2026** con **Oracle Autonomous Database (ADB) en Oracle Cloud**, alias **`bod045xcvvdhu5mz_high`** (TCPS 1522, `adb.sa-santiago-1.oraclecloud.com`), usuario `top_7`. El backend conecta en modo Thin con el wallet `Wallet_BOD045XCVVDHU5MZ/` (ignorado por git) y `npm start` reporta `sql.motor: "oracle"`.
> *MongoDB no está instalado en este PC (la colección se valida en el equipo del compañero), por lo que aquí `mongo_reglas_torneo.motor` queda en `mongo-json-store` (respaldo JSON local).*

- [x] **Conseguir instancia Oracle Database en la nube** → Oracle ADB 26ai, servicio `bod045xcvvdhu5mz_high`, wallet descargado desde OCI y extraído en `Wallet_BOD045XCVVDHU5MZ/`.
- [x] **Ejecutar todos los scripts SQL en SQL*Plus en el orden de `Readme.md`**:
  1. Como `ADMIN`: conceder cuota y privilegios al esquema (`ALTER USER TOP_7 QUOTA UNLIMITED ON DATA;` y `GRANT CREATE SEQUENCE, CREATE TRIGGER, CREATE PROCEDURE TO TOP_7;`). Sin `CREATE SEQUENCE` fallaban las columnas `IDENTITY` con `ORA-01031`.
  2. Como `top_7` (credenciales en `.env`): `creacion_tablas_top_7.sql` → `poblar_tablas.sql` → `Triggers.sql` → `Procedimiento.sql` → `ProcedimientoVenta.sql` → `funcion.sql` → `pkg_ventas.sql` → `pkg_producto.sql` → `cursores_top7.sql`.
  * **Nota:** en `poblar_tablas.sql` se movieron los comentarios `--Local N (n)` a su propia línea. SQL*Plus 21.3 ignoraba silenciosamente las 12 inserciones de `EMPLEADO` cuando el comentario iba después del `;`, lo que arrastraba 240 errores `ORA-02291` en `CONTRATO`, `VENTA`, `PAGO` y `N_N_VENTA_PRODUCTO`. Tras el ajuste la carga quedó completa.
- [x] **Verificar compilación sin errores** de todos los objetos en ADB: `SELECT object_name, object_type, status FROM user_objects WHERE status <> 'VALID';` devolvió **0 filas** (28 tablas, 2 triggers, 2 packages + bodies, 2 funciones y 3 procedimientos `VALID`).
- [x] **Completar `.env` para ADB** (`TOP7_ORACLE_DSN=bod045xcvvdhu5mz_high`, `TOP7_ORACLE_USER=top_7`, ruta y clave del wallet) y reiniciar `npm start`.
- [x] **Comprobar `http://127.0.0.1:3000/api/health` (Oracle)**: `sql.motor: "oracle"` y `oracle_error: null`; 28 tablas con 12 empleados, 12 contratos, 45 ventas, 88 pagos, 20 productos, 60 stocks, 10 eventos, 85 inscripciones y 12 reseñas leídas en vivo.
- [x] **Confirmar `mongo_reglas_torneo.motor: "mongodb"`** en el PC del compañero; en este equipo no hay MongoDB instalado y queda el respaldo JSON local.

---

### Prioridad Media — Mejoras técnicas opcionales
- [ ] **Decidir qué hacer con la auditoría de ventas en Oracle (`Triggers.sql` vs `sqlStore.js`)**:
  * Hoy `tgr_auditoria_ventas_sentencia` solo imprime con `DBMS_OUTPUT.PUT_LINE` y `GET /api/sql/auditoria-ventas` lee únicamente el JSON local (`this._localDb.AUDITORIA_VENTAS`).
  * **Opción A (mantener 28 tablas exactas)**: dejarlo así y explicar en la defensa que el trigger de sentencia registra notificación en consola Oracle (`DBMS_OUTPUT`).
  * **Opción B (persistencia real en Oracle)**: agregar la tabla `AUDITORIA_VENTAS` en `creacion_tablas_top_7.sql`, insertar en ella desde `tgr_auditoria_ventas_sentencia` y consultarla desde `sqlStore.listAuditoriaVentas()` cuando `engine === "oracle"`. *(Nota: cambiaría de 28 a 29 tablas respecto al diagrama actual en `diseño_actualizado/`).*
- [ ] **Opcional — Devolver resultados con `SYS_REFCURSOR` en `pr_cantidad_de_jugadores` y `pr_reporte_stock_critico`**:
  * Hoy `sqlStore.js` sí ejecuta esos procedimientos en Oracle, pero arma el JSON para la web consultando `listProductos()`. Si quieres que los datos mismos salgan directo del cursor del procedimiento, se puede añadir un parámetro `OUT SYS_REFCURSOR`.
- [ ] **Probar `cursores_top7.sql` en vivo con `SET SERVEROUTPUT ON`**:
  * Confirmar que se imprimen los 3 bloques (`RECORD`, `VARRAY` con `SUBSCRIPT_OUTSIDE_LIMIT`, y cursores anidados con `ex_evento_vacio` si se prueba una fecha con un evento sin inscritos).
- [ ] **Ejecutar `MongoDB/operacionas_crud.mongodb.js` en `mongosh` / Compass** (si quieres verificarlo directo fuera de Node.js) y comprobar que al terminar queden las 5 reglas base activas.

---

### Prioridad Baja — Pruebas de flujo completo en Web y Swagger (`/docs`)
- [ ] Probar en `http://127.0.0.1:3000/` (con Oracle + MongoDB vivos):
  - [ ] Filtrar productos por sucursal, categoría y cantidad de jugadores.
  - [ ] Realizar una compra en el carrito y verificar que el stock baje en Oracle (`tgr_modificar_stock`).
  - [ ] Crear un torneo e inscribir un participante; intentar inscribir cuando esté lleno o con horario inválido.
  - [ ] Crear una reseña y verificar que aparezca al recargar.
  - [ ] Probar CRUD completo de reglas en la sección MongoDB (crear, agregar regla con `$push`, editar con `$set`, eliminar regla de prueba).
- [ ] Probar los endpoints clave desde Swagger UI (`http://127.0.0.1:3000/docs`).

---

## 3. Pendientes de Preparación para la Defensa Oral (60% de la nota)

Cada integrante se evalúa **de forma individual** sobre los 3 indicadores de la Situación Evaluativa 2:

- [ ] **`IE1.4.1` (20%) — Argumentar objetos PL/SQL**:
  * Explicar por qué `tgr_modificar_stock` es `BEFORE INSERT ... FOR EACH ROW` con `FOR UPDATE` (evitar sobreventa concurrente) y por qué `tgr_auditoria_ventas_sentencia` es a nivel de sentencia (evitar error de tabla mutante al consultar `VENTA`).
  * Justificar funciones vs. procedimientos (las funciones retornan valor y se usan en `SELECT ... FROM DUAL`; los procedimientos ejecutan procesos transaccionales o reportes).
  * Justificar packages (`PKG_TOP7_VENTA` y `pkg_producto`): encapsulamiento, reutilización, subprogramas públicos vs. privados y bloque constructor de sesión.
- [ ] **`IE2.4.1` (25%) — Integración y reutilización por otras aplicaciones**:
  * Mostrar en vivo cómo el backend Node.js (`backend/sqlStore.js`) y la tienda web / Swagger consumen directamente `PKG_TOP7_VENTA` y `pkg_producto` sin duplicar reglas críticas en el cliente.
  * Explicar `RECORD`, `VARRAY`, cursores explícitos anidados con parámetros y manejo de excepciones (`NO_DATA_FOUND`, `TOO_MANY_ROWS`, `SUBSCRIPT_OUTSIDE_LIMIT`, `DUP_VAL_ON_INDEX`, `ex_evento_vacio`, `RAISE_APPLICATION_ERROR`).
- [ ] **`IE3.1.1` (15%) — Relacional vs. NoSQL y CRUD**:
  * Comparar **Oracle (3NF, claves foráneas, transacciones ACID para ventas, stock y eventos)** frente a **MongoDB (esquema flexible, arreglos y documentos anidados para reglas cambiantes por tipo de juego/torneo)**.
  * Mostrar las operaciones CRUD (`insertOne`, `insertMany`, `find`, `$set`, `$push`, `deleteOne`, `deleteMany`) tanto en `MongoDB/operacionas_crud.mongodb.js` como desde la web/API.

---

## 4. Registro de cambios implementados (12-12-2026)

Conexión del backend a **Oracle Cloud ADB**, servicio `bod045xcvvdhu5mz_high` (Oracle AI Database 26ai, TCPS 1522).

### Archivos modificados
- `backend/config.js`: agrega `ORACLE_WALLET_DIR` y `ORACLE_WALLET_PASSWORD` leídas desde `TOP7_ORACLE_WALLET_*`.
- `backend/sqlStore.js`: `createPool()` ahora pasa `configDir`, `walletLocation` y `walletPassword` cuando existe el wallet (modo Thin de `node-oracledb`).
- `.env`: DSN, usuario y clave de ADB, más la ruta y clave del wallet; la configuración local quedó comentada como alternativa.
- `.env.example`: documenta las nuevas variables `TOP7_ORACLE_WALLET_DIR` y `TOP7_ORACLE_WALLET_PASSWORD`.
- `.gitignore`: ignora `Wallet_BOD045XCVVDHU5MZ.zip` y la carpeta `Wallet_BOD045XCVVDHU5MZ/`.
- `Readme.md`: instrucciones de instalación actualizadas para ADB (wallet, privilegios y `.env`).
- `README_PENDIENTES.md`: Prioridad Crítica actualizada y este registro de cambios.

### Cambios aplicados en la base
- Como `ADMIN`: `ALTER USER TOP_7 QUOTA UNLIMITED ON DATA;` y `GRANT CREATE SEQUENCE, CREATE TRIGGER, CREATE PROCEDURE TO TOP_7;`. Sin `CREATE SEQUENCE`, las columnas `IDENTITY` fallaban con `ORA-01031`.
- Como `TOP_7`: ejecución de los 9 scripts en orden (`creacion_tablas` → `poblar` → `Triggers` → `Procedimiento` → `ProcedimientoVenta` → `funcion` → `pkg_ventas` → `pkg_producto` → `cursores`).
- Resultado: **28 tablas**, **0 objetos inválidos** y carga semilla completa (12 empleados, 12 contratos, 45 ventas, 88 pagos, 20 productos, 60 stocks, 10 eventos, 85 inscripciones y 12 reseñas).

### Verificación
- `GET /api/health` → `sql.motor: "oracle"` y `oracle_error: null`.
- `GET /api/sql/productos` → 20; `/api/sql/sucursales` → 3; `/api/sql/eventos` → 10.
- `SELECT COUNT(*) FROM user_tables` → 28.
- MongoDB sigue con respaldo JSON local en este equipo; la conexión real se valida en el PC del compañero.
