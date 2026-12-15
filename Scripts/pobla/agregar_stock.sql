SET SERVEROUTPUT ON;

-- Procedimiento reutilizable para reponer stock de un producto en una sucursal
CREATE OR REPLACE PROCEDURE pr_agregar_stock(
    p_producto_id IN NUMBER,
    p_sucursal_id IN NUMBER,
    p_cantidad    IN NUMBER
) IS
    v_stock_nuevo STOCK.STOCK_DISPONIBLE%TYPE;
BEGIN
    IF p_cantidad IS NULL OR p_cantidad <= 0 OR p_cantidad <> TRUNC(p_cantidad) THEN
        RAISE_APPLICATION_ERROR(-20003, 'La cantidad a agregar debe ser un entero positivo.');
    END IF;

    UPDATE STOCK
    SET    STOCK_DISPONIBLE = STOCK_DISPONIBLE + p_cantidad
    WHERE  PRODUCTO_ID = p_producto_id
      AND  SUCURSAL_ID = p_sucursal_id
    RETURNING STOCK_DISPONIBLE INTO v_stock_nuevo;

    IF SQL%ROWCOUNT = 0 THEN
        RAISE_APPLICATION_ERROR(
            -20002,
            'No existe registro de stock para el producto ID ' || p_producto_id ||
            ' en la sucursal ID ' || p_sucursal_id || '.'
        );
    END IF;

    DBMS_OUTPUT.PUT_LINE(
        'Stock actualizado | Producto ID ' || p_producto_id ||
        ' | Sucursal ID ' || p_sucursal_id ||
        ' | Nuevo stock: ' || v_stock_nuevo
    );
END pr_agregar_stock;
/

-- Reposicion masiva de stock (suma 15 unidades a todos los productos en todas las sucursales)
BEGIN
    FOR r IN (SELECT PRODUCTO_ID, SUCURSAL_ID FROM STOCK ORDER BY SUCURSAL_ID, PRODUCTO_ID) LOOP
        pr_agregar_stock(r.PRODUCTO_ID, r.SUCURSAL_ID, 15);
    END LOOP;
    COMMIT;
END;
/

-- Ejemplo puntual (descomentar para reponer un solo producto en una sucursal):
-- BEGIN
--     pr_agregar_stock(p_producto_id => 1, p_sucursal_id => 1, p_cantidad => 20);
--     COMMIT;
-- END;
-- /

-- Verificacion rapida
SELECT s.SUCURSAL_ID, p.ID AS PRODUCTO_ID, p.NOMBRE_PRODUCTO, s.STOCK_DISPONIBLE
FROM   STOCK s
JOIN   PRODUCTO p ON p.ID = s.PRODUCTO_ID
ORDER BY s.SUCURSAL_ID, p.ID;
