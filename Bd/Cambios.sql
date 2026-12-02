-- =====================================================
-- MiTienda · Cambios para «Mis pedidos», «Repetir pedido» y valoraciones
-- Se ejecuta SOBRE la base de datos de la práctica, sin borrar nada.
-- Se puede ejecutar más de una vez sin que dé error.
-- =====================================================

-- 1) MIS PEDIDOS
--    Un carrito 'comprado' es un pedido. Guardamos cuándo se compró.
--    estado: 'abierto' = carrito actual · 'comprado' = pedido
alter table carritos
  add column if not exists fecha_compra timestamptz;

alter table carritos
  drop constraint if exists carritos_estado_check;
alter table carritos
  add constraint carritos_estado_check check (estado in ('abierto', 'comprado'));

-- 2) PRECIO EN EL MOMENTO DE LA COMPRA
--    Así un pedido antiguo no cambia de importe si el producto cambia de precio.
--    Vale NULL mientras el carrito está abierto.
alter table carrito_productos
  add column if not exists precio_unitario numeric(10,2) check (precio_unitario >= 0);

-- 3) VALORACIONES
--    Clave primaria (cliente, producto): una valoración por producto y cliente.
--    Cambiar de opinión = UPDATE de esa misma fila.
create table if not exists valoraciones (
  cliente_id  bigint  not null references clientes(id),
  producto_id bigint  not null references productos(id),
  puntuacion  integer not null check (puntuacion between 1 and 5),
  fecha       timestamptz not null default now(),
  primary key (cliente_id, producto_id)
);

-- 4) MEDIA Y NÚMERO DE VALORACIONES POR PRODUCTO («★ 4,5 (2)»)
--    Un producto sin valoraciones no sale en la vista → «Sin valoraciones».
create or replace view resumen_valoraciones
  with (security_invoker = true) as
select producto_id,
       round(avg(puntuacion)::numeric, 1) as media,
       count(*)                           as total
from valoraciones
group by producto_id;

-- 5) RLS, PERMISOS Y POLÍTICAS
alter table valoraciones enable row level security;

grant select, insert, update on valoraciones to anon;
grant select on resumen_valoraciones to anon;

-- Cualquiera puede ver las valoraciones
drop policy if exists "leer valoraciones" on valoraciones;
create policy "leer valoraciones" on valoraciones
  for select to anon using (true);

-- Solo se valora lo que ese cliente ha comprado (carrito en estado 'comprado')
drop policy if exists "valorar lo comprado" on valoraciones;
create policy "valorar lo comprado" on valoraciones
  for insert to anon
  with check (
    exists (
      select 1
      from carrito_productos cp
      join carritos c on c.id = cp.carrito_id
      where c.cliente_id   = valoraciones.cliente_id
        and cp.producto_id = valoraciones.producto_id
        and c.estado = 'comprado'
    )
  );

-- Cambiar de opinión: se puede actualizar la nota, con la misma condición
drop policy if exists "cambiar mi nota" on valoraciones;
create policy "cambiar mi nota" on valoraciones
  for update to anon
  using (true)
  with check (
    exists (
      select 1
      from carrito_productos cp
      join carritos c on c.id = cp.carrito_id
      where c.cliente_id   = valoraciones.cliente_id
        and cp.producto_id = valoraciones.producto_id
        and c.estado = 'comprado'
    )
  );