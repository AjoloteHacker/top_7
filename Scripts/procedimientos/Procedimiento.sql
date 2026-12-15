SET SERVEROUTPUT ON;

-- Procedimiento con parametros: Consulta juegos segun minimo de jugadores (retorna SYS_REFCURSOR)
CREATE OR REPLACE PROCEDURE pr_cantidad_de_jugadores(
    p_cantidad_buscada IN  NUMBER,
    p_resultado        OUT SYS_REFCURSOR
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

    OPEN p_resultado FOR
        SELECT p.id,
               p.sku,
               p.nombre_producto,
               p.precio,
               p.min_jugadores,
               p.max_jugadores,
               p.descripcion,
               ed.nombre AS editorial,
               m.nombre  AS marca,
               idm.nombre AS idioma,
               cp.nombre AS categoria
        FROM   PRODUCTO p
        JOIN   EDITORIAL ed ON p.EDITORIAL_id = ed.id
        JOIN   MARCA m ON p.MARCA_id = m.id
        JOIN   IDIOMA idm ON p.IDIOMA_id = idm.id
        JOIN   CATEGORIA_PRODUCTO cp ON p.CATEGORIA_PRODUCTO_id = cp.id
        WHERE  p.min_jugadores = p_cantidad_buscada
        ORDER BY p.nombre_producto;
END pr_cantidad_de_jugadores;
/

-- Procedimiento sin filtros de entrada (retorna SYS_REFCURSOR): Reporte masivo de productos en stock critico
CREATE OR REPLACE PROCEDURE pr_reporte_stock_critico(
    p_resultado OUT SYS_REFCURSOR
)
IS
    CURSOR c_stock_critico IS
        SELECT p.nombre_producto,
               s.stock_disponible,
               s.stock_minimo,
               suc.nombre AS nombre_sucursal
        FROM   STOCK s
        JOIN   PRODUCTO p ON s.PRODUCTO_id = p.id
        JOIN   SUCURSAL suc ON s.SUCURSAL_id = suc.id
        WHERE  s.stock_disponible <= s.stock_minimo
        ORDER BY suc.nombre, p.nombre_producto;

    v_contador NUMBER := 0;
BEGIN
    DBMS_OUTPUT.PUT_LINE('--- ALERTA MASIVA DE STOCK CRITICO ---');

    FOR reg IN c_stock_critico LOOP
        v_contador := v_contador + 1;
        DBMS_OUTPUT.PUT_LINE(v_contador || '. [' || reg.nombre_sucursal || '] ' ||
                             reg.nombre_producto || ' | Stock: ' || reg.stock_disponible ||
                             ' (Minimo: ' || reg.stock_minimo || ')');
    END LOOP;

    IF v_contador = 0 THEN
        DBMS_OUTPUT.PUT_LINE('No hay productos bajo stock critico.');
    ELSE
        DBMS_OUTPUT.PUT_LINE('Total de alertas de reposicion: ' || v_contador);
    END IF;

    OPEN p_resultado FOR
        SELECT suc.id           AS sucursal_id,
               suc.nombre       AS nombre_sucursal,
               p.id             AS producto_id,
               p.sku,
               p.nombre_producto,
               s.stock_disponible,
               s.stock_minimo
        FROM   STOCK s
        JOIN   PRODUCTO p ON s.PRODUCTO_id = p.id
        JOIN   SUCURSAL suc ON s.SUCURSAL_id = suc.id
        WHERE  s.stock_disponible <= s.stock_minimo
        ORDER BY suc.nombre, p.nombre_producto;
END pr_reporte_stock_critico;
/

-- Pruebas
DECLARE
    v_cur_jugadores SYS_REFCURSOR;
    v_cur_stock     SYS_REFCURSOR;
BEGIN
    -- Prueba procedimiento con parametro de entrada y cursor de salida
    pr_cantidad_de_jugadores(3, v_cur_jugadores);
    CLOSE v_cur_jugadores;

    -- Prueba procedimiento de reporte masivo con cursor de salida
    pr_reporte_stock_critico(v_cur_stock);
    CLOSE v_cur_stock;
END;
/
