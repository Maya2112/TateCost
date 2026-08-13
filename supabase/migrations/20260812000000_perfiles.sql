-- Perfiles de las socias, uno por cada usuario de auth.users.
-- Es la única tabla de la Fase 1 (setup); el motor de costeo y la capa
-- de eventos llegan en fases posteriores.

create table if not exists public.perfiles (
  id uuid primary key references auth.users (id) on delete cascade,
  nombre text not null default '',
  creado_en timestamptz not null default now()
);

alter table public.perfiles enable row level security;

-- Cada socia solo puede ver y editar su propio perfil.
create policy "perfiles_select_propio"
  on public.perfiles for select
  using (auth.uid() = id);

create policy "perfiles_update_propio"
  on public.perfiles for update
  using (auth.uid() = id);

-- Crea automáticamente el perfil cuando se da de alta un usuario nuevo
-- (las cuentas de las socias se crean a mano desde el dashboard de Supabase).
create function public.manejar_usuario_nuevo()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.perfiles (id, nombre)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'nombre', ''));
  return new;
end;
$$;

create trigger al_crear_usuario
  after insert on auth.users
  for each row execute function public.manejar_usuario_nuevo();

-- El trigger es la única forma legítima de invocar esta función; no debe
-- quedar expuesta como RPC pública en /rest/v1/rpc/.
revoke execute on function public.manejar_usuario_nuevo() from public, anon, authenticated;
