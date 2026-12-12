-- Paquete de consultas de productos y stock
CREATE OR REPLACE PACKAGE pkg_producto AS
    -- Procedimiento publico con parametros: Lista los productos segun la cantidad minima de jugadores
    PROCEDURE pr_cantidad_de_jugadores(
        p_cantidad_buscada IN NUMBER
    );

    -- Funcion publica con parametros: Retorna el stock global de un producto en todas las sucursales
    FUNCTION fn_stock_global_producto(
        p_producto_id IN NUMBER
    ) RETURN NUMBER;
END pkg_producto;
/

CREATE OR REPLACE PACKAGE BODY pkg_producto AS

    -- Subprograma privado: Valida que la cantidad buscada sea un entero positivo
    FUNCTION fn_validar_cantidad(p_cantidad IN NUMBER) RETURN BOOLEAN IS
    BEGIN
        RETURN p_cantidad IS NOT NULL AND p_cantidad > 0 AND p_cantidad = TRUNC(p_cantidad);
    END fn_validar_cantidad;

    -- Subprograma privado: Verifica si existe un producto por su ID
    FUNCTION fn_existe_producto(p_producto_id IN NUMBER) RETURN BOOLEAN IS
        v_dummy NUMBER;
    BEGIN
        SELECT 1
        INTO   v_dummy
        FROM   PRODUCTO
        WHERE  id = p_producto_id;
        RETURN TRUE;
    EXCEPTION
        WHEN NO_DATA_FOUND THEN
            RETURN FALSE;
    END fn_existe_producto;

    -- Implementacion: pr_cantidad_de_jugadores
    PROCEDURE pr_cantidad_de_jugadores(
        p_cantidad_buscada IN NUMBER
    )
    IS
        CURSOR cursor_cant_jugadores IS
            SELECT nombre_producto, min_jugadores
            FROM   PRODUCTO
            WHERE  min_jugadores = p_cantidad_buscada
            ORDER BY nombre_producto;

        v_nombre_producto    PRODUCTO.NOMBRE_PRODUCTO%TYPE;
        v_cantidad_jugadores PRODUCTO.MIN_JUGADORES%TYPE;
        v_encontrados        NUMBER := 0;
    BEGIN
        IF NOT fn_validar_cantidad(p_cantidad_buscada) THEN
            RAISE_APPLICATION_ERROR(-20010, 'La cantidad de jugadores debe ser un entero positivo.');
        END IF;

        DBMS_OUTPUT.PUT_LINE('--- Búsqueda para ' || p_cantidad_buscada || ' jugadores ---');

        OPEN cursor_cant_jugadores;
        LOOP
            FETCH cursor_cant_jugadores INTO v_nombre_producto, v_cantidad_jugadores;
            EXIT WHEN cursor_cant_jugadores%NOTFOUND;

            v_encontrados := v_encontrados + 1;
            DBMS_OUTPUT.PUT_LINE(v_encontrados || '. ' || v_nombre_producto || ' (Mínimo: ' || v_cantidad_jugadores || ')');
        END LOOP;
        CLOSE cursor_cant_jugadores;

        IF v_encontrados = 0 THEN
            DBMS_OUTPUT.PUT_LINE('No se encontraron productos para ' || p_cantidad_buscada || ' jugadores.');
        ELSE
            DBMS_OUTPUT.PUT_LINE('Total encontrados: ' || v_encontrados);
        END IF;
    END pr_cantidad_de_jugadores;

    -- Implementacion: fn_stock_global_producto
    FUNCTION fn_stock_global_producto(
        p_producto_id IN NUMBER
    ) RETURN NUMBER IS
        v_stock_total NUMBER := 0;
    BEGIN
        IF NOT fn_existe_producto(p_producto_id) THEN
            RAISE_APPLICATION_ERROR(-20006, 'El producto ' || p_producto_id || ' no existe.');
        END IF;

        SELECT NVL(SUM(stock_disponible), 0)
        INTO   v_stock_total
        FROM   STOCK
        WHERE  PRODUCTO_id = p_producto_id;

        RETURN v_stock_total;
    END fn_stock_global_producto;

-- Bloque de inicializacion (constructor de sesion del paquete)
BEGIN
    DBMS_OUTPUT.PUT_LINE('Inicializacion: pkg_producto cargado en memoria de sesion.');
END pkg_producto;
/

-- Pruebas de paquete
SET SERVEROUTPUT ON;

BEGIN
    pkg_producto.pr_cantidad_de_jugadores(2);
    DBMS_OUTPUT.PUT_LINE('Stock global producto ID 1: ' || pkg_producto.fn_stock_global_producto(1));
END;
/