-- Procedimiento: Agrega un producto a una venta (con cantidad) y actualiza su total
CREATE OR REPLACE PROCEDURE PR_SUMAR_COMPRA (
    P_PRODUCTO_ID IN NUMBER,
    P_VENTA_ID    IN NUMBER,
    P_CANTIDAD    IN NUMBER DEFAULT 1
) AS
    V_VALOR       PRODUCTO.PRECIO%TYPE;
    V_STOCK       STOCK.STOCK_DISPONIBLE%TYPE;
    V_SUCURSAL_ID VENTA.SUCURSAL_ID%TYPE;
BEGIN
    IF P_CANTIDAD IS NULL OR P_CANTIDAD <= 0 OR P_CANTIDAD <> TRUNC(P_CANTIDAD) THEN
        RAISE_APPLICATION_ERROR(-20003, 'La cantidad debe ser un entero positivo.');
    END IF;

    -- Validar venta y obtener sucursal
    BEGIN
        SELECT SUCURSAL_ID
        INTO   V_SUCURSAL_ID
        FROM   VENTA
        WHERE  ID = P_VENTA_ID;
    EXCEPTION
        WHEN NO_DATA_FOUND THEN
            RAISE_APPLICATION_ERROR(-20005, 'La venta ' || P_VENTA_ID || ' no existe.');
    END;

    -- Validar producto y obtener precio
    BEGIN
        SELECT PRECIO
        INTO   V_VALOR
        FROM   PRODUCTO
        WHERE  ID = P_PRODUCTO_ID;
    EXCEPTION
        WHEN NO_DATA_FOUND THEN
            RAISE_APPLICATION_ERROR(-20006, 'El producto ' || P_PRODUCTO_ID || ' no existe.');
    END;

    -- Validar stock en la sucursal
    BEGIN
        SELECT STOCK_DISPONIBLE
        INTO   V_STOCK
        FROM   STOCK
        WHERE  PRODUCTO_ID = P_PRODUCTO_ID
          AND  SUCURSAL_ID = V_SUCURSAL_ID;
    EXCEPTION
        WHEN NO_DATA_FOUND THEN
            RAISE_APPLICATION_ERROR(-20002,
                'No existe registro de stock para el producto ID ' || P_PRODUCTO_ID ||
                ' en la sucursal de la venta.');
    END;

    -- Validar disponibilidad
    IF V_STOCK < P_CANTIDAD THEN
        RAISE_APPLICATION_ERROR(-20001,
            'Stock insuficiente para el producto ID ' || P_PRODUCTO_ID ||
            '. Disponible: ' || V_STOCK || ', Solicitado: ' || P_CANTIDAD);
    END IF;

    -- Registrar producto en venta (dispara tgr_modificar_stock por P_CANTIDAD)
    BEGIN
        INSERT INTO N_N_VENTA_PRODUCTO (VENTA_ID, PRODUCTO_ID, CANTIDAD)
        VALUES (P_VENTA_ID, P_PRODUCTO_ID, P_CANTIDAD);
    EXCEPTION
        WHEN DUP_VAL_ON_INDEX THEN
            RAISE_APPLICATION_ERROR(-20007,
                'El producto ID ' || P_PRODUCTO_ID || ' ya está registrado en la venta ID ' || P_VENTA_ID || '.');
    END;

    -- Actualizar monto total de la venta
    UPDATE VENTA
    SET    TOTAL = TOTAL + (V_VALOR * P_CANTIDAD)
    WHERE  ID = P_VENTA_ID;

END PR_SUMAR_COMPRA;
/
