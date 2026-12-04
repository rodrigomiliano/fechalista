-- Verificaciones SQL de F2 para ejecutar en el proyecto Supabase de pruebas.
-- No contiene credenciales. Ejecutar con SQL Editor, psql o el mecanismo que
-- habilites con el CLI. Los resultados esperados se indican en cada bloque.

-- ---------------------------------------------------------------------------
-- 1. RLS: solo las cuatro tablas de F2.
-- Esperado: 0 filas. No se evaluan objetos ajenos a F2 en public.
-- ---------------------------------------------------------------------------
select c.relname, c.relrowsecurity
from pg_catalog.pg_class c
join pg_catalog.pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public'
  and c.relkind = 'r'
  and c.relname in ('roles', 'perfiles', 'perfiles_privados', 'usuarios_roles')
  and c.relrowsecurity = false;

-- ---------------------------------------------------------------------------
-- 2. Politicas esperadas.
-- Esperado: una fila por tabla/cargo segun el diseno aprobado; sin politicas
-- de insert ni delete para clientes.
-- ---------------------------------------------------------------------------
select tablename, policyname, cmd, roles
from pg_catalog.pg_policies
where schemaname = 'public'
  and tablename in ('roles', 'perfiles', 'perfiles_privados', 'usuarios_roles')
order by tablename, policyname;

-- ---------------------------------------------------------------------------
-- 3. Privilegios a nivel de tabla completa.
-- Esperado: todas las columnas en false para anon y authenticated.
-- ---------------------------------------------------------------------------
select r.rolname as grantee,
       c.relname as table_name,
       pg_catalog.has_table_privilege(r.rolname, c.oid, 'SELECT')     as sel,
       pg_catalog.has_table_privilege(r.rolname, c.oid, 'INSERT')     as ins,
       pg_catalog.has_table_privilege(r.rolname, c.oid, 'UPDATE')     as upd,
       pg_catalog.has_table_privilege(r.rolname, c.oid, 'DELETE')     as del,
       pg_catalog.has_table_privilege(r.rolname, c.oid, 'TRUNCATE')   as trn,
       pg_catalog.has_table_privilege(r.rolname, c.oid, 'REFERENCES') as ref,
       pg_catalog.has_table_privilege(r.rolname, c.oid, 'TRIGGER')    as trg
from pg_catalog.pg_roles r
cross join pg_catalog.pg_class c
join pg_catalog.pg_namespace n on n.oid = c.relnamespace
where r.rolname in ('anon', 'authenticated')
  and n.nspname = 'public'
  and c.relkind = 'r'
  and c.relname in ('roles', 'perfiles', 'perfiles_privados', 'usuarios_roles')
order by 1, 2;

-- Grants declarados de tabla completa. Esperado: 0 filas.
select grantee, table_name, string_agg(privilege_type, ',' order by privilege_type) as privilegios
from information_schema.role_table_grants
where table_schema = 'public'
  and table_name in ('roles', 'perfiles', 'perfiles_privados', 'usuarios_roles')
  and grantee in ('PUBLIC', 'anon', 'authenticated')
group by grantee, table_name
order by 1, 2;

-- ---------------------------------------------------------------------------
-- 4. Privilegios declarados por columna.
-- Esperado: solo la lista blanca aprobada; ninguna fila con grantee PUBLIC.
-- ---------------------------------------------------------------------------
select grantee, table_name, column_name,
       string_agg(privilege_type, ',' order by privilege_type) as privilegios
from information_schema.role_column_grants
where table_schema = 'public'
  and table_name in ('roles', 'perfiles', 'perfiles_privados', 'usuarios_roles')
  and grantee in ('PUBLIC', 'anon', 'authenticated')
group by grantee, table_name, column_name
order by grantee, table_name, column_name;

-- ---------------------------------------------------------------------------
-- 5. Membresias directas y transitivas de anon/authenticated.
-- Esperado en F2: solo anon y authenticated en nivel 0.
-- ---------------------------------------------------------------------------
with recursive membresias as (
  select r.oid as rol_base,
         r.rolname as base,
         r.oid as rol_actual,
         r.rolname as actual,
         0 as nivel,
         array[r.oid] as camino
  from pg_catalog.pg_roles r
  where r.rolname in ('anon', 'authenticated')

  union

  select m.rol_base,
         m.base,
         g.oid,
         g.rolname,
         m.nivel + 1,
         m.camino || g.oid
  from membresias m
  join pg_catalog.pg_auth_members am on am.member = m.rol_actual
  join pg_catalog.pg_roles g on g.oid = am.roleid
  where m.nivel < 10
    and not (g.oid = any(m.camino))
)
select m.base,
       m.actual as rol_en_la_cadena,
       m.nivel,
       p.rolinherit
from membresias m
join pg_catalog.pg_roles p on p.oid = m.rol_actual
order by m.base, m.nivel, m.actual;

-- ---------------------------------------------------------------------------
-- 6. Privilegios heredados por la cadena de memberships.
-- Esperado: solo filas de anon/authenticated en nivel 0 que coincidan con la
-- lista blanca. Cualquier fila con nivel > 0 es un fallo.
--
-- Cada fila conserva la relacion exacta entre rol base, rol heredado, tabla,
-- columna (cuando corresponde) y tipo de privilegio. Los grants de tabla y
-- los grants de columna se unen con UNION ALL, nunca se cruzan por grantee:
-- un grant de tabla no se combina con columnas de otro grant.
-- ---------------------------------------------------------------------------
with recursive membresias as (
  select r.oid as rol_base, r.rolname as base,
         r.oid as rol_actual, r.rolname as actual,
         0 as nivel, array[r.oid] as camino
  from pg_catalog.pg_roles r
  where r.rolname in ('anon', 'authenticated')

  union

  select m.rol_base, m.base, g.oid, g.rolname,
         m.nivel + 1, m.camino || g.oid
  from membresias m
  join pg_catalog.pg_auth_members am on am.member = m.rol_actual
  join pg_catalog.pg_roles g on g.oid = am.roleid
  where m.nivel < 10
    and not (g.oid = any(m.camino))
),
privilegios as (
  -- Grant a nivel de tabla: la columna no aplica.
  select grantee,
         table_name,
         null::text as column_name,
         privilege_type,
         'tabla' as origen_privilegio
  from information_schema.role_table_grants
  where table_schema = 'public'
    and table_name in ('roles', 'perfiles', 'perfiles_privados', 'usuarios_roles')

  union all

  -- Grant a nivel de columna: se conserva la columna exacta de ese grant.
  select grantee,
         table_name,
         column_name::text,
         privilege_type,
         'columna' as origen_privilegio
  from information_schema.role_column_grants
  where table_schema = 'public'
    and table_name in ('roles', 'perfiles', 'perfiles_privados', 'usuarios_roles')
)
select m.base,
       m.actual as rol_con_privilegio,
       m.nivel,
       p.table_name,
       p.column_name,
       p.privilege_type,
       p.origen_privilegio
from membresias m
join privilegios p on p.grantee = m.actual
order by m.base, m.nivel, m.actual, p.table_name, p.column_name nulls first, p.privilege_type;

-- ---------------------------------------------------------------------------
-- 7. Privilegios efectivos por columna.
-- Esperado: true solo en la lista blanca; false en el resto.
-- Esta consulta ya incluye grants de tabla, grants de columna, PUBLIC y
-- memberships directas/indirectas.
-- ---------------------------------------------------------------------------
select r.rolname as grantee,
       c.relname as table_name,
       a.attname as column_name,
       pg_catalog.has_column_privilege(r.rolname, c.oid, a.attnum, 'SELECT')     as sel,
       pg_catalog.has_column_privilege(r.rolname, c.oid, a.attnum, 'INSERT')     as ins,
       pg_catalog.has_column_privilege(r.rolname, c.oid, a.attnum, 'UPDATE')     as upd,
       pg_catalog.has_column_privilege(r.rolname, c.oid, a.attnum, 'REFERENCES') as ref
from pg_catalog.pg_roles r
cross join pg_catalog.pg_class c
join pg_catalog.pg_namespace n on n.oid = c.relnamespace
join pg_catalog.pg_attribute a
  on a.attrelid = c.oid
 and a.attnum > 0
 and not a.attisdropped
where r.rolname in ('anon', 'authenticated')
  and n.nspname = 'public'
  and c.relkind = 'r'
  and c.relname in ('roles', 'perfiles', 'perfiles_privados', 'usuarios_roles')
order by 1, 2, 3;

-- ---------------------------------------------------------------------------
-- 8. PUBLIC, funcion de trigger y schema.
-- Esperado: 0 filas en PUBLIC; false/false en EXECUTE; true/true en USAGE.
-- ---------------------------------------------------------------------------
select 'PUBLIC' as grantee, table_name, null as column_name, privilege_type
from information_schema.role_table_grants
where table_schema = 'public'
  and table_name in ('roles', 'perfiles', 'perfiles_privados', 'usuarios_roles')
  and grantee = 'PUBLIC'
union all
select 'PUBLIC', table_name, column_name, privilege_type
from information_schema.role_column_grants
where table_schema = 'public'
  and table_name in ('roles', 'perfiles', 'perfiles_privados', 'usuarios_roles')
  and grantee = 'PUBLIC';

select pg_catalog.has_function_privilege('anon', 'public.set_actualizado_en()', 'EXECUTE') as anon_exec,
       pg_catalog.has_function_privilege('authenticated', 'public.set_actualizado_en()', 'EXECUTE') as auth_exec;

select pg_catalog.has_schema_privilege('anon', 'public', 'USAGE') as anon_usage,
       pg_catalog.has_schema_privilege('authenticated', 'public', 'USAGE') as auth_usage;

-- ---------------------------------------------------------------------------
-- 9. Diseno especifico F2.
-- Esperado: 0 filas en todos los bloques.
-- ---------------------------------------------------------------------------
-- 9a. Todas las FK de F2 deben ser RESTRICT tanto en DELETE como en UPDATE.
-- Se usan los catalogos nativos: pg_constraint.conrelid apunta por OID a la
-- tabla que posee la FK, asi que no hay joins por nombre de constraint que
-- puedan colisionar entre tablas. contype = 'f' filtra solo foreign keys;
-- confdeltype y confupdtype son las acciones ON DELETE y ON UPDATE reales.
-- Se muestran ambas reglas; cualquier valor distinto de RESTRICT (en
-- particular CASCADE) en cualquiera de las dos columnas aparece aqui y es
-- un fallo. Esperado: 0 filas.
select con.conname as constraint_name,
       rel.relname as table_name,
       case con.confdeltype
         when 'r' then 'RESTRICT'
         when 'c' then 'CASCADE'
         when 'a' then 'NO ACTION'
         when 'n' then 'SET NULL'
         when 'd' then 'SET DEFAULT'
         else con.confdeltype::text
       end as delete_rule,
       case con.confupdtype
         when 'r' then 'RESTRICT'
         when 'c' then 'CASCADE'
         when 'a' then 'NO ACTION'
         when 'n' then 'SET NULL'
         when 'd' then 'SET DEFAULT'
         else con.confupdtype::text
       end as update_rule
from pg_catalog.pg_constraint con
join pg_catalog.pg_class rel on rel.oid = con.conrelid
join pg_catalog.pg_namespace ns on ns.oid = rel.relnamespace
where ns.nspname = 'public'
  and rel.relname in ('roles', 'perfiles', 'perfiles_privados', 'usuarios_roles')
  and con.contype = 'f'
  and (con.confdeltype <> 'r' or con.confupdtype <> 'r');

select indexname
from pg_catalog.pg_indexes
where schemaname = 'public'
  and tablename = 'perfiles_privados'
  and indexdef ilike '%unique%'
  and indexdef ilike '%dni%';

select * from public.roles where codigo <> all (array['arbitro', 'organizador', 'admin']);

-- El trigger se prueba con un UPDATE permitido que no menciona actualizado_en.
-- Para perfiles, el propio usuario puede leer la columna. Para
-- perfiles_privados, la lectura de actualizado_en requiere permiso de revision.
select id, actualizado_en
from public.perfiles
where id = (select auth.uid());
