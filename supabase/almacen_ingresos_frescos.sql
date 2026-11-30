-- 30/11/2026, aprobado por Johany: la pantalla de Almacen toma los ingresos
-- directamente de ingresos_sistema (los que ABA lee de los correos de
-- Delphos a las 7 a. m. y 1:30 p. m.), sin esperar a que un editor abra la
-- app. Mismo reparto que la app: por OC + SKU, E01 antes que E02, la ultima
-- entrega se queda con lo de mas, rechazados fuera, desmedro como recibido
-- y OI cerradas con 90% o mas recibido.
create or replace function public.ingresos_almacen()
returns table (
  categoria text, tipo text, oc bigint, sku text, n_entrega text,
  descripcion text, proveedor text, por_llegar numeric, fecha date, confirmada boolean
)
language sql stable security definer set search_path = public
as $$
  with ing as (
    select i.oc, i.codigo as sku, sum(i.cantidad_ingresada) as total
    from ingresos_sistema i
    where coalesce(i.estado_ingreso_sistema,'') !~* '^rechaz'
    group by i.oc, i.codigo
  ), e as (
    select o.*, greatest(0, coalesce(o.cant_programada,0) + coalesce(o.ajuste_cantidad,0)) as prog,
      coalesce(sum(greatest(0, coalesce(o.cant_programada,0) + coalesce(o.ajuste_cantidad,0)))
        over (partition by o.oc, o.sku order by o.orden_entrega rows between unbounded preceding and 1 preceding), 0) as antes,
      row_number() over (partition by o.oc, o.sku order by o.orden_entrega desc) = 1 as ultima,
      coalesce(ing.total, 0) as total
    from programacion_oc o left join ing on ing.oc = o.oc and ing.sku = o.sku
  ), c as (
    select e.*,
      (case when ultima then greatest(0, total - antes) else least(prog, greatest(0, total - antes)) end)
        + case when desmedro then coalesce(cant_rechazada,0) else 0 end as recibido
    from e
  )
  select
    case when c.proveedor ~* '(cifarma|gab+lan)' then 'Producto terminado' else 'Material de empaque' end,
    case when c.origen = 'Importado' then 'OI' else 'OC' end,
    c.oc::bigint, c.sku::text, c.n_entrega::text, c.descripcion, c.proveedor,
    (c.prog - c.recibido)::numeric,
    coalesce(c.fecha_confirmada, c.fecha_programada_ingreso),
    c.fecha_confirmada is not null
  from c
  where exists (select 1 from perfiles where id = auth.uid() and rol in ('editor','lector','almacen'))
    and coalesce(c.estado_gestion,'') not in ('Cerrado','Orden Anulada')
    and c.prog - c.recibido > 0
    and not (c.origen = 'Importado' and c.recibido > 0 and c.recibido >= c.prog * 0.9)
    and coalesce(c.fecha_confirmada, c.fecha_programada_ingreso) is not null
  order by 9, 7, 3
$$;

revoke all on function public.ingresos_almacen() from public, anon;
grant execute on function public.ingresos_almacen() to authenticated;
