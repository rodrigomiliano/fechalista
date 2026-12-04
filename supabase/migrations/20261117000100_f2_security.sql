-- F2 - RLS, trigger de actualizado_en y privilegios por tabla/columna.
-- Funciones con seguridad de invocador. Sin funciones con privilegios elevados.
-- Sin borrado fisico como operacion de usuario.

create or replace function public.set_actualizado_en()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.actualizado_en := pg_catalog.clock_timestamp();
  return new;
end;
$$;

revoke all on function public.set_actualizado_en() from PUBLIC, anon, authenticated;

create trigger perfiles_set_actualizado_en
before update on public.perfiles
for each row execute function public.set_actualizado_en();

create trigger perfiles_privados_set_actualizado_en
before update on public.perfiles_privados
for each row execute function public.set_actualizado_en();

alter table public.roles enable row level security;
alter table public.perfiles enable row level security;
alter table public.perfiles_privados enable row level security;
alter table public.usuarios_roles enable row level security;

create policy roles_select_publico on public.roles
  for select to anon, authenticated
  using (es_interno = false);

create policy roles_select_admin on public.roles
  for select to authenticated
  using (
    exists (
      select 1
      from public.usuarios_roles ur
      where ur.usuario_id = (select auth.uid())
        and ur.rol_codigo = 'admin'
    )
  );

create policy perfiles_select_propio on public.perfiles
  for select to authenticated
  using (id = (select auth.uid()));

create policy perfiles_update_propio on public.perfiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

create policy perfiles_privados_select_propio on public.perfiles_privados
  for select to authenticated
  using (usuario_id = (select auth.uid()));

create policy perfiles_privados_update_propio on public.perfiles_privados
  for update to authenticated
  using (usuario_id = (select auth.uid()))
  with check (usuario_id = (select auth.uid()));

create policy usuarios_roles_select_propios on public.usuarios_roles
  for select to authenticated
  using (usuario_id = (select auth.uid()));

-- Limpieza de privilegios preexistentes: tabla completa y columna por columna.
revoke all on table
  public.roles,
  public.perfiles,
  public.perfiles_privados,
  public.usuarios_roles
  from PUBLIC, anon, authenticated;

revoke select (codigo, nombre, es_interno, creado_en),
      insert (codigo, nombre, es_interno, creado_en),
      update (codigo, nombre, es_interno, creado_en),
      references (codigo, nombre, es_interno, creado_en)
  on table public.roles from PUBLIC, anon, authenticated;

revoke select (id, nombre_publico, bio, estado_cuenta, creado_en, actualizado_en),
      insert (id, nombre_publico, bio, estado_cuenta, creado_en, actualizado_en),
      update (id, nombre_publico, bio, estado_cuenta, creado_en, actualizado_en),
      references (id, nombre_publico, bio, estado_cuenta, creado_en, actualizado_en)
  on table public.perfiles from PUBLIC, anon, authenticated;

revoke select (usuario_id, nombre_legal, dni, fecha_nacimiento, whatsapp,
               fl_id, origen, creado_en, actualizado_en),
      insert (usuario_id, nombre_legal, dni, fecha_nacimiento, whatsapp,
               fl_id, origen, creado_en, actualizado_en),
      update (usuario_id, nombre_legal, dni, fecha_nacimiento, whatsapp,
               fl_id, origen, creado_en, actualizado_en),
      references (usuario_id, nombre_legal, dni, fecha_nacimiento, whatsapp,
               fl_id, origen, creado_en, actualizado_en)
  on table public.perfiles_privados from PUBLIC, anon, authenticated;

revoke select (usuario_id, rol_codigo, asignado_en, asignado_por),
      insert (usuario_id, rol_codigo, asignado_en, asignado_por),
      update (usuario_id, rol_codigo, asignado_en, asignado_por),
      references (usuario_id, rol_codigo, asignado_en, asignado_por)
  on table public.usuarios_roles from PUBLIC, anon, authenticated;

-- Lista blanca final de privilegios de cliente.
grant select (codigo, nombre) on public.roles to anon, authenticated;

grant select (id, nombre_publico, bio, estado_cuenta, creado_en, actualizado_en) on public.perfiles to authenticated;
grant update (nombre_publico, bio) on public.perfiles to authenticated;

grant select (usuario_id, nombre_legal, dni, fecha_nacimiento, whatsapp) on public.perfiles_privados to authenticated;
grant update (nombre_legal, dni, fecha_nacimiento, whatsapp) on public.perfiles_privados to authenticated;

grant select (usuario_id, rol_codigo, asignado_en) on public.usuarios_roles to authenticated;
