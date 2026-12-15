-- 1. Trigger a nivel de fila (Row-level): Descuenta stock de la sucursal al vender un producto
CREATE OR REPLACE TRIGGER tgr_modificar_stock
BEFORE INSERT ON N_N_VENTA_PRODUCTO
FOR EACH ROW
DECLARE
    v_id_sucursal  STOCK.SUCURSAL_ID%TYPE;
    v_stock_actual STOCK.STOCK_DISPONIBLE%TYPE;
    v_cantidad     NUMBER;
BEGIN
    v_cantidad := NVL(:NEW.CANTIDAD, 1);

    IF v_cantidad <= 0 THEN
        RAISE_APPLICATION_ERROR(-20003, 'La cantidad vendida debe ser mayor a cero.');
    END IF;

    -- Obtener sucursal de la venta
    SELECT SUCURSAL_ID
    INTO   v_id_sucursal
    FROM   VENTA
    WHERE  ID = :NEW.VENTA_ID;

    -- Bloquear fila y leer stock disponible
    SELECT STOCK_DISPONIBLE
    INTO   v_stock_actual
    FROM   STOCK
    WHERE  PRODUCTO_ID = :NEW.PRODUCTO_ID
      AND  SUCURSAL_ID = v_id_sucursal
    FOR UPDATE;

    -- Validar stock
    IF v_stock_actual < v_cantidad THEN
        RAISE_APPLICATION_ERROR(
            -20001,
            'Stock insuficiente para el producto ID ' || :NEW.PRODUCTO_ID ||
            '. Disponible: ' || v_stock_actual || ', Solicitado: ' || v_cantidad
        );
    END IF;

    -- Descontar stock segun cantidad comprada
    UPDATE STOCK
    SET    STOCK_DISPONIBLE = STOCK_DISPONIBLE - v_cantidad
    WHERE  PRODUCTO_ID = :NEW.PRODUCTO_ID
      AND  SUCURSAL_ID = v_id_sucursal;

EXCEPTION
    WHEN NO_DATA_FOUND THEN
        RAISE_APPLICATION_ERROR(
            -20002,
            'No existe registro de stock para el producto ID ' || :NEW.PRODUCTO_ID ||
            ' en la sucursal de la venta.'
        );
END tgr_modificar_stock;
/

-- 2. Trigger a nivel de sentencia (Statement-level): Auditoria persistente y notificacion tras operaciones en VENTA
CREATE OR REPLACE TRIGGER tgr_auditoria_ventas_sentencia
AFTER INSERT OR UPDATE ON VENTA
DECLARE
    v_evento          VARCHAR2(20);
    v_total_ventas    NUMBER;
    v_monto_acumulado NUMBER(15);
BEGIN
    IF INSERTING THEN
        v_evento := 'INSERT';
    ELSE
        v_evento := 'UPDATE';
    END IF;

    -- En un trigger de sentencia si se puede consultar la tabla VENTA sin error de tabla mutante
    SELECT COUNT(*), NVL(SUM(TOTAL), 0)
    INTO   v_total_ventas, v_monto_acumulado
    FROM   VENTA;

    INSERT INTO AUDITORIA_VENTAS (evento, total_ventas, monto_acumulado, usuario_bd)
    VALUES (v_evento, v_total_ventas, v_monto_acumulado, USER);

    DBMS_OUTPUT.PUT_LINE(
        'Auditoria (Trigger Sentencia): ' || v_evento ||
        ' en VENTA | Total boletas: ' || v_total_ventas ||
        ' | Acumulado: $' || v_monto_acumulado
    );
END tgr_auditoria_ventas_sentencia;
/

-- Pruebas de verificación (no mutan los datos semilla gracias a SAVEPOINT/ROLLBACK)
SET SERVEROUTPUT ON;

DECLARE
    v_stock_antes   STOCK.STOCK_DISPONIBLE%TYPE;
    v_stock_despues STOCK.STOCK_DISPONIBLE%TYPE;
    v_aud_despues   NUMBER;
BEGIN
    SELECT STOCK_DISPONIBLE
    INTO   v_stock_antes
    FROM   STOCK
    WHERE  PRODUCTO_ID = 1
      AND  SUCURSAL_ID = 1;

    SAVEPOINT sp_prueba_triggers;

    -- Activa trigger de fila tgr_modificar_stock con cantidad > 1
    INSERT INTO N_N_VENTA_PRODUCTO (VENTA_ID, PRODUCTO_ID, CANTIDAD)
    VALUES (1, 1, 2);

    -- Activa trigger de sentencia tgr_auditoria_ventas_sentencia
    UPDATE VENTA
    SET    TOTAL = TOTAL + 109800
    WHERE  ID = 1;

    SELECT STOCK_DISPONIBLE
    INTO   v_stock_despues
    FROM   STOCK
    WHERE  PRODUCTO_ID = 1
      AND  SUCURSAL_ID = 1;

    SELECT COUNT(*) INTO v_aud_despues FROM AUDITORIA_VENTAS;

    DBMS_OUTPUT.PUT_LINE(
        'Verificacion triggers OK | Stock antes: ' || v_stock_antes ||
        ' -> despues: ' || v_stock_despues ||
        ' | Registros auditoria en tx: ' || v_aud_despues
    );

    ROLLBACK TO sp_prueba_triggers;
END;
/
