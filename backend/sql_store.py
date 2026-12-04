import re
import sqlite3
from datetime import datetime
from typing import Any

from backend.config import BASE_DIR, ORACLE_DSN, ORACLE_PASSWORD, ORACLE_USER, SQLITE_PATH

POBLA_SQL_PATH = BASE_DIR / "Scripts" / "pobla" / "poblar_tablas.sql"

SQLITE_SCHEMA = """
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS PAIS (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nombre TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS CARGO (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nombre TEXT NOT NULL,
    descripcion TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS CATEGORIA_EVENTO (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nombre TEXT NOT NULL,
    descripcion TEXT
);

CREATE TABLE IF NOT EXISTS CATEGORIA_PRODUCTO (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nombre TEXT NOT NULL,
    descripcion TEXT
);

CREATE TABLE IF NOT EXISTS CLIENTE (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    primer_nombre TEXT NOT NULL,
    segundo_nombre TEXT,
    primer_apellido TEXT NOT NULL,
    segundo_apellido TEXT,
    rut TEXT NOT NULL,
    email TEXT,
    telefono TEXT
);

CREATE TABLE IF NOT EXISTS EDITORIAL (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nombre TEXT NOT NULL,
    telefono TEXT NOT NULL,
    email TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS IDIOMA (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nombre TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS MARCA (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nombre TEXT NOT NULL,
    telefono TEXT NOT NULL,
    email TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS METODO_PAGO (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nombre TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS PROVEEDOR (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nombre TEXT NOT NULL,
    telefono TEXT NOT NULL,
    email TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS TIPO_REVIEW (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nombre TEXT NOT NULL,
    descripcion TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS REGION (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nombre TEXT NOT NULL,
    PAIS_id INTEGER NOT NULL REFERENCES PAIS(id)
);

CREATE TABLE IF NOT EXISTS REVIEW (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    titulo TEXT,
    mensaje TEXT NOT NULL,
    TIPO_REVIEW_id INTEGER NOT NULL REFERENCES TIPO_REVIEW(id),
    CLIENTE_id INTEGER NOT NULL REFERENCES CLIENTE(id)
);

CREATE TABLE IF NOT EXISTS TIPO_EVENTO (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nombre TEXT NOT NULL,
    inicio_evento TEXT NOT NULL,
    final_evento TEXT NOT NULL,
    cupo_maximo INTEGER,
    descripcion TEXT,
    CATEGORIA_EVENTO_id INTEGER NOT NULL REFERENCES CATEGORIA_EVENTO(id)
);

CREATE TABLE IF NOT EXISTS PRODUCTO (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    sku TEXT NOT NULL,
    nombre_producto TEXT NOT NULL,
    precio INTEGER NOT NULL,
    min_jugadores INTEGER,
    max_jugadores INTEGER,
    descripcion TEXT,
    EDITORIAL_id INTEGER NOT NULL REFERENCES EDITORIAL(id),
    MARCA_id INTEGER NOT NULL REFERENCES MARCA(id),
    IDIOMA_id INTEGER NOT NULL REFERENCES IDIOMA(id),
    CATEGORIA_PRODUCTO_id INTEGER NOT NULL REFERENCES CATEGORIA_PRODUCTO(id),
    PROVEEDOR_id INTEGER NOT NULL REFERENCES PROVEEDOR(id)
);

CREATE TABLE IF NOT EXISTS CIUDAD (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nombre TEXT NOT NULL,
    REGION_id INTEGER NOT NULL REFERENCES REGION(id)
);

CREATE TABLE IF NOT EXISTS LOCALIDAD (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nombre TEXT NOT NULL,
    REGION_id INTEGER NOT NULL REFERENCES REGION(id)
);

CREATE TABLE IF NOT EXISTS CALLE (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nombre TEXT NOT NULL,
    CIUDAD_id INTEGER NOT NULL REFERENCES CIUDAD(id),
    LOCALIDAD_id INTEGER NOT NULL REFERENCES LOCALIDAD(id)
);

CREATE TABLE IF NOT EXISTS SUCURSAL (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nombre TEXT NOT NULL,
    numero_contacto TEXT NOT NULL,
    email_contacto TEXT NOT NULL,
    hora_apertura TEXT NOT NULL,
    hora_cierre TEXT NOT NULL,
    CALLE_id INTEGER NOT NULL REFERENCES CALLE(id)
);

CREATE TABLE IF NOT EXISTS EMPLEADO (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    primer_nombre TEXT NOT NULL,
    segundo_nombre TEXT,
    primer_apellido TEXT NOT NULL,
    segundo_apellido TEXT,
    CARGO_id INTEGER NOT NULL REFERENCES CARGO(id),
    SUCURSAL_id INTEGER NOT NULL REFERENCES SUCURSAL(id)
);

CREATE TABLE IF NOT EXISTS EVENTO (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nombre TEXT NOT NULL,
    descripcion TEXT NOT NULL,
    TIPO_EVENTO_id INTEGER NOT NULL REFERENCES TIPO_EVENTO(id),
    SUCURSAL_id INTEGER NOT NULL REFERENCES SUCURSAL(id)
);

CREATE TABLE IF NOT EXISTS STOCK (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    stock_disponible INTEGER NOT NULL,
    stock_minimo INTEGER NOT NULL,
    SUCURSAL_id INTEGER NOT NULL REFERENCES SUCURSAL(id),
    PRODUCTO_id INTEGER NOT NULL REFERENCES PRODUCTO(id)
);

CREATE TABLE IF NOT EXISTS VENTA (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    fecha_venta TEXT NOT NULL,
    total INTEGER NOT NULL,
    nro_boleta TEXT,
    SUCURSAL_id INTEGER NOT NULL REFERENCES SUCURSAL(id),
    CLIENTE_id INTEGER NOT NULL REFERENCES CLIENTE(id),
    METODO_PAGO_id INTEGER NOT NULL REFERENCES METODO_PAGO(id),
    EMPLEADO_id INTEGER NOT NULL REFERENCES EMPLEADO(id)
);

CREATE TABLE IF NOT EXISTS CONTRATO (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    inicio_contrato TEXT NOT NULL,
    fin_contrato TEXT,
    EMPLEADO_id INTEGER NOT NULL REFERENCES EMPLEADO(id)
);

CREATE TABLE IF NOT EXISTS ANEXO_CONTRATO (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    CONTRATO_id INTEGER NOT NULL REFERENCES CONTRATO(id)
);

CREATE TABLE IF NOT EXISTS INSCRIPCION (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    fecha_inscripcion TEXT NOT NULL,
    asistio TEXT NOT NULL,
    EVENTO_id INTEGER NOT NULL REFERENCES EVENTO(id)
);

CREATE TABLE IF NOT EXISTS PAGO (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    cantidad INTEGER NOT NULL,
    precio_unitario INTEGER NOT NULL,
    descuento_aplicado INTEGER,
    VENTA_id INTEGER NOT NULL REFERENCES VENTA(id)
);

CREATE TABLE IF NOT EXISTS N_N_VENTA_PRODUCTO (
    VENTA_id INTEGER NOT NULL REFERENCES VENTA(id),
    PRODUCTO_id INTEGER NOT NULL REFERENCES PRODUCTO(id),
    PRIMARY KEY (VENTA_id, PRODUCTO_id)
);

CREATE TABLE IF NOT EXISTS AUDITORIA_VENTAS (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    evento TEXT NOT NULL,
    venta_id INTEGER NOT NULL,
    nro_boleta TEXT,
    total_registrado INTEGER,
    fecha_log TEXT NOT NULL
);
"""

SQLITE_TRIGGERS = """
DROP TRIGGER IF EXISTS tgr_modificar_stock;
CREATE TRIGGER tgr_modificar_stock
BEFORE INSERT ON N_N_VENTA_PRODUCTO
FOR EACH ROW
BEGIN
    SELECT RAISE(ABORT, 'ORA-20002: No existe registro de stock para el producto en la sucursal de la venta.')
    WHERE NOT EXISTS (
        SELECT 1
        FROM STOCK s
        JOIN VENTA v ON v.id = NEW.VENTA_id
        WHERE s.PRODUCTO_id = NEW.PRODUCTO_id
          AND s.SUCURSAL_id = v.SUCURSAL_id
    );

    SELECT RAISE(ABORT, 'ORA-20001: Stock insuficiente para el producto en la sucursal.')
    WHERE (
        SELECT s.stock_disponible
        FROM STOCK s
        JOIN VENTA v ON v.id = NEW.VENTA_id
        WHERE s.PRODUCTO_id = NEW.PRODUCTO_id
          AND s.SUCURSAL_id = v.SUCURSAL_id
    ) < 1;

    UPDATE STOCK
    SET stock_disponible = stock_disponible - 1
    WHERE PRODUCTO_id = NEW.PRODUCTO_id
      AND SUCURSAL_id = (SELECT SUCURSAL_id FROM VENTA WHERE id = NEW.VENTA_id);
END;

DROP TRIGGER IF EXISTS tgr_auditoria_ventas_insert;
CREATE TRIGGER tgr_auditoria_ventas_insert
AFTER INSERT ON VENTA
FOR EACH ROW
BEGIN
    INSERT INTO AUDITORIA_VENTAS (evento, venta_id, nro_boleta, total_registrado, fecha_log)
    VALUES ('INSERT', NEW.id, NEW.nro_boleta, NEW.total, datetime('now', 'localtime'));
END;

DROP TRIGGER IF EXISTS tgr_auditoria_ventas_update;
CREATE TRIGGER tgr_auditoria_ventas_update
AFTER UPDATE ON VENTA
FOR EACH ROW
BEGIN
    INSERT INTO AUDITORIA_VENTAS (evento, venta_id, nro_boleta, total_registrado, fecha_log)
    VALUES ('UPDATE', NEW.id, NEW.nro_boleta, NEW.total, datetime('now', 'localtime'));
END;
"""


class SqlBusinessError(Exception):
    def __init__(self, message: str, status_code: int = 400):
        super().__init__(message)
        self.message = message
        self.status_code = status_code


class SqlStore:
    """Capa relacional SQL (SQLite 3NF + triggers por defecto, u Oracle si está configurado)."""

    def __init__(self) -> None:
        self.engine = "sqlite"
        if ORACLE_DSN and ORACLE_USER and ORACLE_PASSWORD:
            try:
                import oracledb  # noqa: F401
                self.engine = "oracle"
            except ImportError:
                self.engine = "sqlite"

        SQLITE_PATH.parent.mkdir(parents=True, exist_ok=True)
        self._init_sqlite()

    def _connect(self) -> sqlite3.Connection:
        conn = sqlite3.connect(SQLITE_PATH)
        conn.row_factory = sqlite3.Row
        conn.execute("PRAGMA foreign_keys = ON;")
        return conn

    def _convert_pobla_sql_to_sqlite(self, raw_sql: str) -> str:
        lines = []
        for line in raw_sql.splitlines():
            stripped = line.strip()
            if stripped.upper().startswith("SET DEFINE") or stripped.upper() == "COMMIT;":
                continue
            lines.append(line)
        cleaned = "\n".join(lines)
        cleaned = re.sub(r"\bTIMESTAMP\s+'([^']+)'", r"'\1'", cleaned, flags=re.IGNORECASE)
        cleaned = re.sub(r"\bDATE\s+'([^']+)'", r"'\1'", cleaned, flags=re.IGNORECASE)
        cleaned = re.sub(
            r"\bMOD\s*\(([^,]+),\s*([^)]+)\)",
            r"((\1) % (\2))",
            cleaned,
            flags=re.IGNORECASE,
        )
        return cleaned

    def _init_sqlite(self) -> None:
        with self._connect() as conn:
            conn.executescript(SQLITE_SCHEMA)
            count = conn.execute("SELECT COUNT(*) FROM PRODUCTO").fetchone()[0]
            if count == 0:
                raw_sql = POBLA_SQL_PATH.read_text(encoding="utf-8")
                seed_sql = self._convert_pobla_sql_to_sqlite(raw_sql)
                conn.executescript(seed_sql)
            # Compilar triggers después de poblar (mismo orden del Readme.md)
            conn.executescript(SQLITE_TRIGGERS)

    def get_status(self) -> dict[str, Any]:
        with self._connect() as conn:
            tablas = conn.execute(
                "SELECT COUNT(*) FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'"
            ).fetchone()[0]
            productos = conn.execute("SELECT COUNT(*) FROM PRODUCTO").fetchone()[0]
            ventas = conn.execute("SELECT COUNT(*) FROM VENTA").fetchone()[0]
            eventos = conn.execute("SELECT COUNT(*) FROM EVENTO").fetchone()[0]
            resenas = conn.execute("SELECT COUNT(*) FROM REVIEW").fetchone()[0]
        return {
            "motor": self.engine,
            "base_datos": str(SQLITE_PATH.name),
            "tablas": tablas,
            "productos": productos,
            "ventas": ventas,
            "eventos": eventos,
            "resenas": resenas,
        }

    # --- SUCURSALES Y EMPLEADOS ---
    def list_sucursales(self) -> list[dict[str, Any]]:
        with self._connect() as conn:
            sucursales = conn.execute(
                """
                SELECT s.id, s.nombre, s.numero_contacto, s.email_contacto,
                       substr(s.hora_apertura, 12, 5) AS hora_apertura,
                       substr(s.hora_cierre, 12, 5) AS hora_cierre,
                       c.nombre AS direccion, l.nombre AS comuna,
                       ci.nombre AS ciudad, r.nombre AS region
                FROM SUCURSAL s
                JOIN CALLE c ON s.CALLE_id = c.id
                JOIN LOCALIDAD l ON c.LOCALIDAD_id = l.id
                JOIN CIUDAD ci ON c.CIUDAD_id = ci.id
                JOIN REGION r ON ci.REGION_id = r.id
                ORDER BY s.id
                """
            ).fetchall()

            empleados = conn.execute(
                """
                SELECT e.id, e.SUCURSAL_id,
                       TRIM(e.primer_nombre || ' ' ||
                            COALESCE(e.segundo_nombre || ' ', '') ||
                            e.primer_apellido ||
                            COALESCE(' ' || e.segundo_apellido, '')) AS nombre_completo,
                       ca.nombre AS cargo
                FROM EMPLEADO e
                JOIN CARGO ca ON e.CARGO_id = ca.id
                ORDER BY e.id
                """
            ).fetchall()

        emp_by_branch: dict[int, list[dict[str, Any]]] = {}
        for emp in empleados:
            emp_by_branch.setdefault(emp["SUCURSAL_id"], []).append(
                {"id": emp["id"], "nombre": emp["nombre_completo"], "cargo": emp["cargo"]}
            )

        result = []
        for s in sucursales:
            item = dict(s)
            item["horario"] = f"{item['hora_apertura']} - {item['hora_cierre']} hrs"
            item["equipo"] = emp_by_branch.get(item["id"], [])
            result.append(item)
        return result

    def list_empleados(self) -> list[dict[str, Any]]:
        with self._connect() as conn:
            rows = conn.execute(
                """
                SELECT e.id,
                       TRIM(e.primer_nombre || ' ' ||
                            COALESCE(e.segundo_nombre || ' ', '') ||
                            e.primer_apellido ||
                            COALESCE(' ' || e.segundo_apellido, '')) AS nombre_completo,
                       ca.nombre AS cargo,
                       s.id AS sucursal_id,
                       s.nombre AS sucursal
                FROM EMPLEADO e
                JOIN CARGO ca ON e.CARGO_id = ca.id
                JOIN SUCURSAL s ON e.SUCURSAL_id = s.id
                ORDER BY e.id
                """
            ).fetchall()
        return [dict(r) for r in rows]

    def list_clientes(self) -> list[dict[str, Any]]:
        with self._connect() as conn:
            rows = conn.execute(
                """
                SELECT id,
                       TRIM(primer_nombre || ' ' ||
                            COALESCE(segundo_nombre || ' ', '') ||
                            primer_apellido ||
                            COALESCE(' ' || segundo_apellido, '')) AS nombre_completo,
                       rut, email, telefono
                FROM CLIENTE
                ORDER BY id
                """
            ).fetchall()
        return [dict(r) for r in rows]

    def list_metodos_pago(self) -> list[dict[str, Any]]:
        with self._connect() as conn:
            rows = conn.execute("SELECT id, nombre FROM METODO_PAGO ORDER BY id").fetchall()
        return [dict(r) for r in rows]

    # --- PRODUCTOS Y STOCK ---
    def list_productos(self, sucursal_id: int | None = None, categoria: str | None = None, q: str | None = None) -> list[dict[str, Any]]:
        with self._connect() as conn:
            rows = conn.execute(
                """
                SELECT p.id, p.sku, p.nombre_producto AS nombre, p.precio,
                       p.min_jugadores AS minJugadores, p.max_jugadores AS maxJugadores,
                       p.descripcion,
                       ed.nombre AS editorial, m.nombre AS marca,
                       i.nombre AS idioma, cp.nombre AS categoria
                FROM PRODUCTO p
                JOIN EDITORIAL ed ON p.EDITORIAL_id = ed.id
                JOIN MARCA m ON p.MARCA_id = m.id
                JOIN IDIOMA i ON p.IDIOMA_id = i.id
                JOIN CATEGORIA_PRODUCTO cp ON p.CATEGORIA_PRODUCTO_id = cp.id
                ORDER BY p.id
                """
            ).fetchall()

            stock_rows = conn.execute(
                "SELECT PRODUCTO_id, SUCURSAL_id, stock_disponible, stock_minimo FROM STOCK"
            ).fetchall()

        stock_map: dict[int, dict[str, int]] = {}
        min_map: dict[int, int] = {}
        for sr in stock_rows:
            pid = sr["PRODUCTO_id"]
            stock_map.setdefault(pid, {})[str(sr["SUCURSAL_id"])] = sr["stock_disponible"]
            min_map[pid] = sr["stock_minimo"]

        featured_ids = {1, 2, 4, 5, 7, 9, 19, 20}
        result = []
        for row in rows:
            item = dict(row)
            item["stockMinimo"] = min_map.get(item["id"], 5)
            item["stockPorSucursal"] = stock_map.get(item["id"], {})
            item["destacado"] = item["id"] in featured_ids
            if sucursal_id is not None:
                item["stockSucursalActiva"] = item["stockPorSucursal"].get(str(sucursal_id), 0)

            if categoria and categoria != "Todas" and item["categoria"].lower() != categoria.lower():
                continue
            if q:
                hay = f"{item['nombre']} {item['sku']} {item['marca']} {item['editorial']} {item['categoria']} {item['descripcion']}".lower()
                if q.lower() not in hay:
                    continue
            result.append(item)
        return result

    def pr_cantidad_de_jugadores(self, cantidad_buscada: int) -> dict[str, Any]:
        """Equivalente SQL a pr_cantidad_de_jugadores / pkg_producto.pr_cantidad_de_jugadores."""
        with self._connect() as conn:
            rows = conn.execute(
                """
                SELECT p.id, p.sku, p.nombre_producto, p.min_jugadores, p.max_jugadores, p.precio,
                       cp.nombre AS categoria
                FROM PRODUCTO p
                JOIN CATEGORIA_PRODUCTO cp ON p.CATEGORIA_PRODUCTO_id = cp.id
                WHERE p.min_jugadores = ?
                ORDER BY p.id
                """,
                (cantidad_buscada,),
            ).fetchall()
        return {
            "procedimiento": "pr_cantidad_de_jugadores",
            "parametro_p_cantidad_buscada": cantidad_buscada,
            "total_encontrados": len(rows),
            "productos": [dict(r) for r in rows],
        }

    def pr_reporte_stock_critico(self) -> dict[str, Any]:
        """Equivalente SQL a pr_reporte_stock_critico / PKG_TOP7_VENTA.PR_REPORTE_STOCK_CRITICO."""
        with self._connect() as conn:
            rows = conn.execute(
                """
                SELECT s.id AS stock_id, suc.id AS sucursal_id, suc.nombre AS nombre_sucursal,
                       p.id AS producto_id, p.sku, p.nombre_producto,
                       s.stock_disponible, s.stock_minimo
                FROM STOCK s
                JOIN PRODUCTO p ON s.PRODUCTO_id = p.id
                JOIN SUCURSAL suc ON s.SUCURSAL_id = suc.id
                WHERE s.stock_disponible <= s.stock_minimo
                ORDER BY suc.nombre, p.nombre_producto
                """
            ).fetchall()
        return {
            "procedimiento": "PKG_TOP7_VENTA.PR_REPORTE_STOCK_CRITICO",
            "total_alertas": len(rows),
            "alertas": [dict(r) for r in rows],
        }

    def get_resumen_global_producto(self, producto_id: int) -> dict[str, Any]:
        """Equivalente SQL al bloque RECORD + SUM(stock_disponible) de cursores_top7.sql."""
        with self._connect() as conn:
            row = conn.execute(
                """
                SELECT p.id, p.sku, p.nombre_producto AS juego, p.precio,
                       SUM(s.stock_disponible) AS stock_global,
                       c.nombre AS categoria, m.nombre AS marca
                FROM PRODUCTO p
                JOIN STOCK s ON p.id = s.PRODUCTO_id
                JOIN CATEGORIA_PRODUCTO c ON p.CATEGORIA_PRODUCTO_id = c.id
                JOIN MARCA m ON p.MARCA_id = m.id
                WHERE p.id = ?
                GROUP BY p.id, p.sku, p.nombre_producto, p.precio, c.nombre, m.nombre
                """,
                (producto_id,),
            ).fetchone()
            if not row:
                raise SqlBusinessError(f"El producto ID {producto_id} no existe.", status_code=404)
            detalle = conn.execute(
                """
                SELECT suc.id AS sucursal_id, suc.nombre AS sucursal,
                       s.stock_disponible, s.stock_minimo
                FROM STOCK s
                JOIN SUCURSAL suc ON s.SUCURSAL_id = suc.id
                WHERE s.PRODUCTO_id = ?
                ORDER BY suc.id
                """,
                (producto_id,),
            ).fetchall()
        data = dict(row)
        data["detalle_por_sucursal"] = [dict(d) for d in detalle]
        return data

    # --- VENTAS Y FUNCIONES/PAQUETES PL/SQL ---
    def f_total_ventas_historico(self) -> dict[str, Any]:
        """Equivalente SQL a PKG_TOP7_VENTA.F_TOTAL_VENTAS_HISTORICO."""
        with self._connect() as conn:
            row = conn.execute(
                "SELECT COALESCE(SUM(total), 0) AS total_historico, COUNT(*) AS total_boletas FROM VENTA"
            ).fetchone()
        total = row["total_historico"]
        return {
            "funcion": "PKG_TOP7_VENTA.F_TOTAL_VENTAS_HISTORICO",
            "total_historico": total,
            "iva_estimado_19": round(total * 0.19),
            "cantidad_boletas": row["total_boletas"],
        }

    def f_calcular_total_vendido_empleado_por_mes(
        self, id_empleado: int, mes: int, anio: int
    ) -> dict[str, Any]:
        """Equivalente SQL a PKG_TOP7_VENTA.F_CALCULAR_TOTAL_VENDIDO_EMPLEADO_POR_MES."""
        with self._connect() as conn:
            emp = conn.execute(
                """
                SELECT id,
                       TRIM(primer_nombre || ' ' ||
                            COALESCE(segundo_nombre || ' ', '') ||
                            primer_apellido ||
                            COALESCE(' ' || segundo_apellido, '')) AS nombre_completo
                FROM EMPLEADO
                WHERE id = ?
                """,
                (id_empleado,),
            ).fetchone()
            if not emp:
                raise SqlBusinessError(
                    f"Empleado ID {id_empleado} no encontrado en el sistema.", status_code=404
                )

            row = conn.execute(
                """
                SELECT COALESCE(SUM(total), 0) AS total_vendido, COUNT(*) AS boletas
                FROM VENTA
                WHERE EMPLEADO_id = ?
                  AND CAST(strftime('%m', fecha_venta) AS INTEGER) = ?
                  AND CAST(strftime('%Y', fecha_venta) AS INTEGER) = ?
                """,
                (id_empleado, mes, anio),
            ).fetchone()
        return {
            "funcion": "PKG_TOP7_VENTA.F_CALCULAR_TOTAL_VENDIDO_EMPLEADO_POR_MES",
            "empleado_id": id_empleado,
            "empleado": emp["nombre_completo"],
            "mes": mes,
            "anio": anio,
            "total_vendido": row["total_vendido"],
            "cantidad_boletas": row["boletas"],
            "resultado_formateado": f"{emp['nombre_completo']}: ${row['total_vendido']}",
        }

    def list_ventas(self, limit: int = 25) -> list[dict[str, Any]]:
        with self._connect() as conn:
            rows = conn.execute(
                """
                SELECT v.id, v.fecha_venta, v.total, v.nro_boleta,
                       s.nombre AS sucursal,
                       mp.nombre AS metodo_pago,
                       TRIM(c.primer_nombre || ' ' || c.primer_apellido) AS cliente,
                       TRIM(e.primer_nombre || ' ' || e.primer_apellido) AS empleado
                FROM VENTA v
                JOIN SUCURSAL s ON v.SUCURSAL_id = s.id
                JOIN METODO_PAGO mp ON v.METODO_PAGO_id = mp.id
                JOIN CLIENTE c ON v.CLIENTE_id = c.id
                JOIN EMPLEADO e ON v.EMPLEADO_id = e.id
                ORDER BY v.id DESC
                LIMIT ?
                """,
                (limit,),
            ).fetchall()
        return [dict(r) for r in rows]

    def crear_venta(self, payload: dict[str, Any]) -> dict[str, Any]:
        """Crea una venta completa (VENTA + N_N_VENTA_PRODUCTO + PAGO), disparando tgr_modificar_stock."""
        sucursal_id = int(payload["sucursal_id"])
        cliente_id = int(payload.get("cliente_id", 1))
        metodo_pago_id = int(payload.get("metodo_pago_id", 5))
        empleado_id = int(payload.get("empleado_id", 1))
        items = payload.get("items") or []
        if not items:
            raise SqlBusinessError("Debe incluir al menos un producto en 'items'.")

        with self._connect() as conn:
            if not conn.execute("SELECT 1 FROM SUCURSAL WHERE id = ?", (sucursal_id,)).fetchone():
                raise SqlBusinessError(f"La sucursal {sucursal_id} no existe.", status_code=404)
            if not conn.execute("SELECT 1 FROM CLIENTE WHERE id = ?", (cliente_id,)).fetchone():
                raise SqlBusinessError(f"El cliente {cliente_id} no existe.", status_code=404)
            if not conn.execute("SELECT 1 FROM METODO_PAGO WHERE id = ?", (metodo_pago_id,)).fetchone():
                raise SqlBusinessError(f"El método de pago {metodo_pago_id} no existe.", status_code=404)
            if not conn.execute("SELECT 1 FROM EMPLEADO WHERE id = ?", (empleado_id,)).fetchone():
                raise SqlBusinessError(f"El empleado {empleado_id} no existe.", status_code=404)

            next_num = conn.execute("SELECT COALESCE(MAX(id), 0) + 100500 FROM VENTA").fetchone()[0]
            nro_boleta = f"B-{next_num}"
            fecha_hoy = datetime.now().strftime("%Y-%m-%d")

            cur = conn.execute(
                """
                INSERT INTO VENTA (fecha_venta, total, nro_boleta, SUCURSAL_id, CLIENTE_id, METODO_PAGO_id, EMPLEADO_id)
                VALUES (?, 0, ?, ?, ?, ?, ?)
                """,
                (fecha_hoy, nro_boleta, sucursal_id, cliente_id, metodo_pago_id, empleado_id),
            )
            venta_id = cur.lastrowid

            total_calculado = 0
            detalle_boleta = []
            try:
                for item in items:
                    producto_id = int(item["producto_id"])
                    cantidad = int(item.get("cantidad", 1))
                    if cantidad < 1:
                        raise SqlBusinessError("La cantidad por producto debe ser al menos 1.")

                    prod = conn.execute(
                        "SELECT id, nombre_producto, precio FROM PRODUCTO WHERE id = ?",
                        (producto_id,),
                    ).fetchone()
                    if not prod:
                        raise SqlBusinessError(f"El producto {producto_id} no existe.", status_code=404)

                    # Inserta en N_N_VENTA_PRODUCTO (dispara tgr_modificar_stock para 1ra unidad)
                    conn.execute(
                        "INSERT INTO N_N_VENTA_PRODUCTO (VENTA_id, PRODUCTO_id) VALUES (?, ?)",
                        (venta_id, producto_id),
                    )
                    # Si cantidad > 1, validar y descontar unidades adicionales
                    if cantidad > 1:
                        stock_row = conn.execute(
                            "SELECT stock_disponible FROM STOCK WHERE PRODUCTO_id = ? AND SUCURSAL_id = ?",
                            (producto_id, sucursal_id),
                        ).fetchone()
                        restante = cantidad - 1
                        if not stock_row or stock_row["stock_disponible"] < restante:
                            raise SqlBusinessError(
                                f"Stock insuficiente para {prod['nombre_producto']} (solicitado: {cantidad})."
                            )
                        conn.execute(
                            "UPDATE STOCK SET stock_disponible = stock_disponible - ? WHERE PRODUCTO_id = ? AND SUCURSAL_id = ?",
                            (restante, producto_id, sucursal_id),
                        )

                    conn.execute(
                        """
                        INSERT INTO PAGO (cantidad, precio_unitario, descuento_aplicado, VENTA_id)
                        VALUES (?, ?, 0, ?)
                        """,
                        (cantidad, prod["precio"], venta_id),
                    )
                    subtotal = prod["precio"] * cantidad
                    total_calculado += subtotal
                    detalle_boleta.append(
                        {
                            "producto_id": producto_id,
                            "nombre": prod["nombre_producto"],
                            "cantidad": cantidad,
                            "precio_unitario": prod["precio"],
                            "subtotal": subtotal,
                        }
                    )

                conn.execute("UPDATE VENTA SET total = ? WHERE id = ?", (total_calculado, venta_id))
                conn.commit()
            except sqlite3.IntegrityError as exc:
                conn.rollback()
                raise SqlBusinessError(str(exc), status_code=400) from exc
            except Exception:
                conn.rollback()
                raise

            suc = conn.execute("SELECT nombre, CALLE_id FROM SUCURSAL WHERE id = ?", (sucursal_id,)).fetchone()
            calle = conn.execute("SELECT nombre FROM CALLE WHERE id = ?", (suc["CALLE_id"],)).fetchone()
            mp = conn.execute("SELECT nombre FROM METODO_PAGO WHERE id = ?", (metodo_pago_id,)).fetchone()

        return {
            "venta_id": venta_id,
            "nro_boleta": nro_boleta,
            "fecha_venta": fecha_hoy,
            "sucursal_id": sucursal_id,
            "sucursal": suc["nombre"],
            "direccion": calle["nombre"],
            "metodo_pago": mp["nombre"],
            "total": total_calculado,
            "detalle": detalle_boleta,
        }

    def pr_sumar_compra(self, venta_id: int, producto_id: int) -> dict[str, Any]:
        """Equivalente SQL a PKG_TOP7_VENTA.PR_SUMAR_COMPRA + trigger tgr_modificar_stock."""
        with self._connect() as conn:
            venta = conn.execute("SELECT id, total, SUCURSAL_id FROM VENTA WHERE id = ?", (venta_id,)).fetchone()
            if not venta:
                raise SqlBusinessError(f"ORA-20005: La venta {venta_id} no existe.", status_code=404)

            prod = conn.execute(
                "SELECT id, nombre_producto, precio FROM PRODUCTO WHERE id = ?", (producto_id,)
            ).fetchone()
            if not prod:
                raise SqlBusinessError(f"ORA-20006: El producto {producto_id} no existe.", status_code=404)

            try:
                conn.execute(
                    "INSERT INTO N_N_VENTA_PRODUCTO (VENTA_id, PRODUCTO_id) VALUES (?, ?)",
                    (venta_id, producto_id),
                )
                nuevo_total = venta["total"] + prod["precio"]
                conn.execute("UPDATE VENTA SET total = ? WHERE id = ?", (nuevo_total, venta_id))
                conn.commit()
            except sqlite3.IntegrityError as exc:
                conn.rollback()
                msg = str(exc)
                if "UNIQUE" in msg or "PRIMARY KEY" in msg:
                    raise SqlBusinessError(
                        f"ORA-20007: El producto ID {producto_id} ya está registrado en la venta ID {venta_id}.",
                        status_code=409,
                    ) from exc
                raise SqlBusinessError(msg, status_code=400) from exc

            stock_actual = conn.execute(
                "SELECT stock_disponible FROM STOCK WHERE PRODUCTO_id = ? AND SUCURSAL_id = ?",
                (producto_id, venta["SUCURSAL_id"]),
            ).fetchone()["stock_disponible"]

        return {
            "procedimiento": "PKG_TOP7_VENTA.PR_SUMAR_COMPRA",
            "venta_id": venta_id,
            "producto_id": producto_id,
            "producto": prod["nombre_producto"],
            "precio_agregado": prod["precio"],
            "nuevo_total_venta": nuevo_total,
            "stock_restante_sucursal": stock_actual,
        }

    # --- EVENTOS E INSCRIPCIONES ---
    def list_eventos(self) -> list[dict[str, Any]]:
        with self._connect() as conn:
            rows = conn.execute(
                """
                SELECT e.id, e.nombre, e.descripcion,
                       ce.nombre AS categoria,
                       s.id AS sucursal_id,
                       s.nombre AS sucursal_nombre,
                       te.inicio_evento, te.final_evento,
                       te.cupo_maximo,
                       (SELECT COUNT(*) FROM INSCRIPCION i WHERE i.EVENTO_id = e.id) AS inscritos
                FROM EVENTO e
                JOIN TIPO_EVENTO te ON e.TIPO_EVENTO_id = te.id
                JOIN CATEGORIA_EVENTO ce ON te.CATEGORIA_EVENTO_id = ce.id
                JOIN SUCURSAL s ON e.SUCURSAL_id = s.id
                ORDER BY te.inicio_evento, e.id
                """
            ).fetchall()
        result = []
        for r in rows:
            item = dict(r)
            dt_ini = datetime.strptime(item["inicio_evento"], "%Y-%m-%d %H:%M:%S")
            dt_fin = datetime.strptime(item["final_evento"], "%Y-%m-%d %H:%M:%S")
            meses = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"]
            item["fecha"] = f"{dt_ini.day:02d} {meses[dt_ini.month - 1]} {dt_ini.year}"
            item["horario"] = f"{dt_ini.strftime('%H:%M')} - {dt_fin.strftime('%H:%M')}"
            result.append(item)
        return result

    def consultar_asistencia_por_fecha(self, fecha_iso: str) -> dict[str, Any]:
        """Equivalente al bloque de cursores anidados de cursores_top7.sql (por fecha YYYY-MM-DD)."""
        with self._connect() as conn:
            eventos = conn.execute(
                """
                SELECT e.id, e.nombre, s.nombre AS sucursal
                FROM EVENTO e
                JOIN TIPO_EVENTO te ON e.TIPO_EVENTO_id = te.id
                JOIN SUCURSAL s ON e.SUCURSAL_id = s.id
                WHERE date(te.inicio_evento) = date(?)
                ORDER BY e.id
                """,
                (fecha_iso,),
            ).fetchall()

            salida = []
            for ev in eventos:
                ins = conn.execute(
                    """
                    SELECT id, fecha_inscripcion, asistio
                    FROM INSCRIPCION
                    WHERE EVENTO_id = ?
                    ORDER BY id
                    """,
                    (ev["id"],),
                ).fetchall()
                salida.append(
                    {
                        "evento_id": ev["id"],
                        "nombre_evento": ev["nombre"],
                        "sucursal": ev["sucursal"],
                        "total_registrados": len(ins),
                        "inscripciones": [dict(i) for i in ins],
                    }
                )
        return {"fecha": fecha_iso, "torneos_encontrados": len(salida), "eventos": salida}

    def crear_inscripcion(self, evento_id: int, asistio: str = "N") -> dict[str, Any]:
        asistio_val = "S" if str(asistio).upper() == "S" else "N"
        with self._connect() as conn:
            ev = conn.execute(
                """
                SELECT e.id, e.nombre, te.cupo_maximo,
                       (SELECT COUNT(*) FROM INSCRIPCION i WHERE i.EVENTO_id = e.id) AS inscritos
                FROM EVENTO e
                JOIN TIPO_EVENTO te ON e.TIPO_EVENTO_id = te.id
                WHERE e.id = ?
                """,
                (evento_id,),
            ).fetchone()
            if not ev:
                raise SqlBusinessError(f"El evento {evento_id} no existe.", status_code=404)
            if ev["cupo_maximo"] is not None and ev["inscritos"] >= ev["cupo_maximo"]:
                raise SqlBusinessError(f"El evento '{ev['nombre']}' no tiene cupos disponibles.", status_code=409)

            ahora = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
            cur = conn.execute(
                "INSERT INTO INSCRIPCION (fecha_inscripcion, asistio, EVENTO_id) VALUES (?, ?, ?)",
                (ahora, asistio_val, evento_id),
            )
            conn.commit()
            inscripcion_id = cur.lastrowid

        return {
            "inscripcion_id": inscripcion_id,
            "evento_id": evento_id,
            "evento": ev["nombre"],
            "fecha_inscripcion": ahora,
            "asistio": asistio_val,
            "inscritos_actuales": ev["inscritos"] + 1,
        }

    def eliminar_inscripcion(self, inscripcion_id: int) -> dict[str, Any]:
        with self._connect() as conn:
            row = conn.execute(
                "SELECT id, EVENTO_id FROM INSCRIPCION WHERE id = ?", (inscripcion_id,)
            ).fetchone()
            if not row:
                raise SqlBusinessError(f"La inscripción {inscripcion_id} no existe.", status_code=404)
            conn.execute("DELETE FROM INSCRIPCION WHERE id = ?", (inscripcion_id,))
            conn.commit()
        return {"eliminada": True, "inscripcion_id": inscripcion_id, "evento_id": row["EVENTO_id"]}

    # --- RESEÑAS ---
    def list_resenas(self, tipo: str | None = None) -> list[dict[str, Any]]:
        with self._connect() as conn:
            rows = conn.execute(
                """
                SELECT r.id, r.titulo, r.mensaje, tr.nombre AS tipo,
                       TRIM(c.primer_nombre || ' ' ||
                            COALESCE(c.segundo_nombre || ' ', '') ||
                            c.primer_apellido) AS autor
                FROM REVIEW r
                JOIN TIPO_REVIEW tr ON r.TIPO_REVIEW_id = tr.id
                JOIN CLIENTE c ON r.CLIENTE_id = c.id
                ORDER BY r.id DESC
                """
            ).fetchall()
        res = [dict(r) for r in rows]
        if tipo and tipo != "Todas":
            res = [r for r in res if r["tipo"].lower() == tipo.lower()]
        return res

    def crear_resena(self, payload: dict[str, Any]) -> dict[str, Any]:
        autor = (payload.get("autor") or "").strip()
        titulo = (payload.get("titulo") or "").strip()
        mensaje = (payload.get("mensaje") or "").strip()
        tipo = (payload.get("tipo") or "Producto").strip()

        if not autor or not mensaje:
            raise SqlBusinessError("Los campos 'autor' y 'mensaje' son obligatorios.")

        with self._connect() as conn:
            tr = conn.execute(
                "SELECT id, nombre FROM TIPO_REVIEW WHERE LOWER(nombre) = LOWER(?)", (tipo,)
            ).fetchone()
            if not tr:
                raise SqlBusinessError(f"Tipo de reseña '{tipo}' no válido.", status_code=400)

            partes = autor.split()
            primer_nombre = partes[0][:30]
            primer_apellido = (" ".join(partes[1:]) if len(partes) > 1 else "Comunidad")[:30]
            cliente = conn.execute(
                "SELECT id FROM CLIENTE WHERE LOWER(primer_nombre) = LOWER(?) AND LOWER(primer_apellido) = LOWER(?)",
                (primer_nombre, primer_apellido),
            ).fetchone()
            if cliente:
                cliente_id = cliente["id"]
            else:
                rut_sim = f"99{int(datetime.now().timestamp()) % 1000000}-K"
                cur_cli = conn.execute(
                    "INSERT INTO CLIENTE (primer_nombre, primer_apellido, rut) VALUES (?, ?, ?)",
                    (primer_nombre, primer_apellido, rut_sim),
                )
                cliente_id = cur_cli.lastrowid

            cur = conn.execute(
                "INSERT INTO REVIEW (titulo, mensaje, TIPO_REVIEW_id, CLIENTE_id) VALUES (?, ?, ?, ?)",
                (titulo or None, mensaje, tr["id"], cliente_id),
            )
            conn.commit()
            review_id = cur.lastrowid

        return {
            "id": review_id,
            "titulo": titulo or "Opinión de cliente",
            "mensaje": mensaje,
            "tipo": tr["nombre"],
            "autor": autor,
        }

    def list_auditoria_ventas(self, limit: int = 20) -> list[dict[str, Any]]:
        with self._connect() as conn:
            rows = conn.execute(
                "SELECT * FROM AUDITORIA_VENTAS ORDER BY id DESC LIMIT ?", (limit,)
            ).fetchall()
        return [dict(r) for r in rows]
