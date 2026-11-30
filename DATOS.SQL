-- MiTienda · Datos de prueba
-- Ejecutar DESPUÉS de tienda.sql

-- Categorías (4)
insert into categorias (id, nombre) values
  (1, 'Electrónica'),
  (2, 'Hogar'),
  (3, 'Deportes'),
  (4, 'Libros');

-- Productos (12) · dos agotados (stock 0) para probar el badge "Agotado"
insert into productos (id, nombre, descripcion, precio, stock, categoria_id) values
  (1,  'Auriculares Bluetooth', 'Inalámbricos con cancelación de ruido', 19.90, 15, 1),
  (2,  'Ratón inalámbrico',     'Ergonómico, 1600 DPI',                  12.50,  8, 1),
  (3,  'Cargador USB-C 30W',    'Carga rápida compatible con móviles',   24.99,  0, 1),
  (4,  'Taza de cerámica',      'Capacidad 350 ml, apta para microondas', 7.95, 30, 2),
  (5,  'Lámpara de escritorio', 'LED regulable con brazo flexible',      29.00,  5, 2),
  (6,  'Set de 3 cojines',      'Funda de algodón lavable',              22.40,  3, 2),
  (7,  'Esterilla de yoga',     'Antideslizante, 6 mm de grosor',        14.90, 12, 3),
  (8,  'Botella térmica',       'Acero inoxidable, 750 ml',              16.75,  0, 3),
  (9,  'Cuerda para saltar',    'Con rodamientos y mangos de espuma',     8.99, 20, 3),
  (10, 'Novela de misterio',    'Edición de bolsillo',                    9.95, 10, 4),
  (11, 'Guía de JavaScript',    'Desde cero hasta nivel intermedio',     34.50,  4, 4),
  (12, 'Cuaderno de dibujo',    'A4, 100 hojas de 120 g',                11.20,  2, 4);

-- Clientes (4)
insert into clientes (id, nombre, email) values
  (1, 'Lucía Martín',  'lucia.martin@example.com'),
  (2, 'Carlos Ruiz',   'carlos.ruiz@example.com'),
  (3, 'Ana Gómez',     'ana.gomez@example.com'),
  (4, 'Javier López',  'javier.lopez@example.com');

-- Carritos (2)
insert into carritos (id, estado, cliente_id) values
  (1, 'abierto', 1),   -- Lucía Martín
  (2, 'abierto', 2);   -- Carlos Ruiz

-- Líneas de carrito (4)
-- Lucía: 2 × 19,90 + 1 × 14,90 = 54,70 €
insert into carrito_productos (carrito_id, producto_id, cantidad) values
  (1, 1, 2),
  (1, 7, 1),
  (2, 4, 3),
  (2, 10, 1);

-- Como hemos puesto los id a mano, ajustamos los contadores
-- para que los próximos inserts desde la web no choquen.
select setval(pg_get_serial_sequence('categorias', 'id'), (select max(id) from categorias));
select setval(pg_get_serial_sequence('productos',  'id'), (select max(id) from productos));
select setval(pg_get_serial_sequence('clientes',   'id'), (select max(id) from clientes));
select setval(pg_get_serial_sequence('carritos',   'id'), (select max(id) from carritos));
