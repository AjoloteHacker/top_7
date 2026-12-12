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
* **MongoDB (`MongoDB/operacionas_crud.mongodb.js` y BD local viva)**: script idempotente, colección `top7_db.reglas_personalizadas` restaurada con las 5 reglas limpias y conectada en vivo desde `.env`.
* **Backend (`backend/sqlStore.js`)**: conectado a `PKG_TOP7_VENTA` y `pkg_producto` en modo Oracle, con validaciones consistentes (`crearEvento`, `crearResena`, `stockMinimo`).

---

## 2. Cambios y pruebas pendientes (por prioridad)

### Prioridad Crítica — Levantar y validar Oracle Database en vivo
> Actualmente `.env` tiene MongoDB conectado en vivo, pero `TOP7_ORACLE_DSN` está vacío porque en este PC no había una instancia Oracle activa en el puerto `1521`.

- [ ] **Conseguir/encender instancia Oracle Database** (local, VM o laboratorio Duoc UC) y anotar su `host:puerto/servicio` (ej. `localhost:1521/XEPDB1` o `localhost:1521/FREEPDB1`).
- [ ] **Ejecutar todos los scripts SQL en SQL Developer / SQL*Plus en el orden de `Readme.md`**:
  1. Como `SYS`/`SYSTEM`: `0 - Creacion usuario desarrollador.sql`.
  2. Como `usuario` (`123456`): `creacion_tablas_top_7.sql` → `poblar_tablas.sql` → `Triggers.sql` → `Procedimiento.sql` → `ProcedimientoVenta.sql` → `funcion.sql` → `pkg_ventas.sql` → `pkg_producto.sql` → `cursores_top7.sql`.
- [ ] **Verificar compilación sin errores** de todos los objetos en Oracle (`SELECT object_name, object_type, status FROM user_objects WHERE status <> 'VALID';` debe devolver 0 filas).
- [ ] **Completar `TOP7_ORACLE_DSN` en `.env`** y reiniciar `npm start`.
- [ ] **Comprobar `http://127.0.0.1:3000/api/health`**: confirmar que `sql.motor` diga `"oracle"` y `mongo_reglas_torneo.motor` diga `"mongodb"`.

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
