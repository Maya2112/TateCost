-- Catálogo de insumos (ingredientes) del motor de costeo.
-- costo_neto NO se persiste aquí: se calcula en la app con
-- lib/calculos/costeo.ts (precio_compra / (1 - merma_pct)), para que nunca
-- quede desincronizado si cambia el precio o la merma.

create table if not exists public.ingredientes (
  id uuid primary key default gen_random_uuid(),
  codigo text not null unique,
  nombre text not null,
  familia text not null default '',
  unidad_compra text not null check (unidad_compra in ('kg', 'lt', 'pza', 'paquete')),
  precio_compra numeric(12, 2) not null check (precio_compra >= 0),
  merma_pct numeric(5, 4) not null default 0 check (merma_pct >= 0 and merma_pct < 1),
  actualizado_en timestamptz not null default now()
);

alter table public.ingredientes enable row level security;

-- Sin roles diferenciados en el MVP: cualquier socia autenticada puede
-- leer y modificar el catálogo completo.
create policy "ingredientes_select_autenticados"
  on public.ingredientes for select
  to authenticated
  using (true);

create policy "ingredientes_insert_autenticados"
  on public.ingredientes for insert
  to authenticated
  with check (true);

create policy "ingredientes_update_autenticados"
  on public.ingredientes for update
  to authenticated
  using (true)
  with check (true);

create policy "ingredientes_delete_autenticados"
  on public.ingredientes for delete
  to authenticated
  using (true);

-- actualizado_en se mantiene solo, la app nunca lo escribe.
create function public.set_actualizado_en()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.actualizado_en = now();
  return new;
end;
$$;

create trigger ingredientes_actualizado_en
  before update on public.ingredientes
  for each row execute function public.set_actualizado_en();

-- NOTA para la Fase 3: aquí el DELETE de un insumo es directo, sin
-- soft-delete. Cuando receta_ingredientes empiece a referenciar
-- ingredientes, revisar si conviene migrar a borrado lógico (columna
-- `activo boolean`) o restringir el DELETE con una FK ON DELETE RESTRICT,
-- para no poder borrar un insumo que esté en uso en una receta activa.
