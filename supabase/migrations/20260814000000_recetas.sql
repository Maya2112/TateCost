-- Motor de costeo: sub-recetas y platillos, y las líneas que los componen.
-- costo_por_porcion NO se persiste aquí (igual que costo_neto en
-- ingredientes): se calcula en la app con lib/calculos/costeo.ts a partir
-- de receta_ingredientes, para que nunca quede desincronizado cuando
-- cambian precios de insumos o de sub-recetas anidadas.

create table if not exists public.recetas (
  id uuid primary key default gen_random_uuid(),
  codigo text not null unique,
  nombre text not null,
  tipo text not null check (tipo in ('sub_receta', 'platillo')),
  rendimiento_cantidad numeric(12, 3) not null check (rendimiento_cantidad > 0),
  rendimiento_unidad text not null check (rendimiento_unidad in ('porciones', 'kg', 'lt', 'pza')),
  actualizado_en timestamptz not null default now()
);

alter table public.recetas enable row level security;

create policy "recetas_select_autenticados"
  on public.recetas for select
  to authenticated
  using (true);

create policy "recetas_insert_autenticados"
  on public.recetas for insert
  to authenticated
  with check (true);

create policy "recetas_update_autenticados"
  on public.recetas for update
  to authenticated
  using (true)
  with check (true);

create policy "recetas_delete_autenticados"
  on public.recetas for delete
  to authenticated
  using (true);

create trigger recetas_actualizado_en
  before update on public.recetas
  for each row execute function public.set_actualizado_en();

-- Líneas de cada receta: cada línea usa un insumo O una sub-receta, nunca
-- ambos ni ninguno. 'porciones' es la unidad de captura para líneas que
-- referencian una sub-receta que rinde en porciones; es un concepto
-- distinto de 'pza' (unidad de compra de un insumo), por eso son valores
-- separados aunque numéricamente se comporten igual (factor 1 a 1).
create table if not exists public.receta_ingredientes (
  id uuid primary key default gen_random_uuid(),
  receta_id uuid not null references public.recetas (id) on delete cascade,
  ingrediente_id uuid references public.ingredientes (id),
  sub_receta_id uuid references public.recetas (id),
  cantidad_bruta numeric(12, 3) not null check (cantidad_bruta > 0),
  unidad text not null check (unidad in ('g', 'kg', 'ml', 'lt', 'pza', 'paquete', 'porciones')),
  constraint receta_ingredientes_una_referencia
    check (num_nonnulls(ingrediente_id, sub_receta_id) = 1)
);

alter table public.receta_ingredientes enable row level security;

create policy "receta_ingredientes_select_autenticados"
  on public.receta_ingredientes for select
  to authenticated
  using (true);

create policy "receta_ingredientes_insert_autenticados"
  on public.receta_ingredientes for insert
  to authenticated
  with check (true);

create policy "receta_ingredientes_update_autenticados"
  on public.receta_ingredientes for update
  to authenticated
  using (true)
  with check (true);

create policy "receta_ingredientes_delete_autenticados"
  on public.receta_ingredientes for delete
  to authenticated
  using (true);

create index if not exists receta_ingredientes_receta_id_idx on public.receta_ingredientes (receta_id);
create index if not exists receta_ingredientes_ingrediente_id_idx on public.receta_ingredientes (ingrediente_id);
create index if not exists receta_ingredientes_sub_receta_id_idx on public.receta_ingredientes (sub_receta_id);

-- sub_receta_id debe apuntar a una receta de tipo 'sub_receta': un
-- platillo (lo que ve el cliente) no puede ser componente de otra receta.
create function public.validar_tipo_sub_receta()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  tipo_referido text;
begin
  if new.sub_receta_id is not null then
    select tipo into tipo_referido from public.recetas where id = new.sub_receta_id;
    if tipo_referido is distinct from 'sub_receta' then
      raise exception 'sub_receta_id debe apuntar a una receta de tipo sub_receta';
    end if;
  end if;
  return new;
end;
$$;

create trigger receta_ingredientes_validar_tipo_sub_receta
  before insert or update on public.receta_ingredientes
  for each row execute function public.validar_tipo_sub_receta();

-- Evita ciclos: una sub-receta no puede depender, directa o
-- indirectamente, de la receta que la está usando como componente.
create function public.prevenir_ciclo_receta()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  hay_ciclo boolean;
begin
  if new.sub_receta_id is null then
    return new;
  end if;

  if new.sub_receta_id = new.receta_id then
    raise exception 'una receta no puede usarse a sí misma como sub-receta';
  end if;

  -- Todo lo que new.sub_receta_id usa, directa o indirectamente, como
  -- sub-receta. Si new.receta_id aparece ahí, agregar esta línea cerraría
  -- el ciclo (receta_id -> sub_receta_id -> ... -> receta_id).
  with recursive dependencias as (
    select sub_receta_id as receta_dependencia
    from public.receta_ingredientes
    where receta_id = new.sub_receta_id and sub_receta_id is not null
    union
    select ri.sub_receta_id
    from public.receta_ingredientes ri
    join dependencias d on ri.receta_id = d.receta_dependencia
    where ri.sub_receta_id is not null
  )
  select exists (
    select 1 from dependencias where receta_dependencia = new.receta_id
  ) into hay_ciclo;

  if hay_ciclo then
    raise exception 'esta combinación crearía un ciclo entre recetas';
  end if;

  return new;
end;
$$;

create trigger receta_ingredientes_prevenir_ciclo
  before insert or update on public.receta_ingredientes
  for each row execute function public.prevenir_ciclo_receta();

-- NOTA: ingrediente_id y sub_receta_id no tienen ON DELETE CASCADE/SET
-- NULL a propósito. El default de Postgres (NO ACTION) bloquea el borrado
-- de un insumo o sub-receta mientras esté referenciado en alguna línea; la
-- app captura ese error (23503) y muestra un mensaje claro en vez de
-- dejarlo pasar crudo (ver src/app/insumos/acciones.ts y
-- src/app/recetas/acciones.ts).
