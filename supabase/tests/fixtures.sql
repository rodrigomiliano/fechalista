-- Datos ficticios para F2. Sin datos personales reales.
-- Requiere que los usuarios de Auth ya existan en el proyecto de pruebas:
--   a@example.test
--   b@example.test
--   admin@example.test
-- Las contrasenas se entregan solo por variable de entorno al script de pruebas.
-- Todas las cuentas quedan en pendiente_de_activacion: F2 no activa ni suspende.

begin;

-- Validacion previa obligatoria. Sin este bloque, un INSERT ... SELECT sobre
-- auth.users con cero filas terminaria sin error y los fixtures quedarian
-- incompletos sin aviso. Se listan todos los correos faltantes y se aborta.
do $$
declare
  requeridos text[] := array['a@example.test', 'b@example.test', 'admin@example.test'];
  faltantes text[] := array[]::text[];
  correo text;
begin
  foreach correo in array requeridos loop
    if not exists (select 1 from auth.users u where u.email = correo) then
      faltantes := array_append(faltantes, correo);
    end if;
  end loop;

  if coalesce(array_length(faltantes, 1), 0) > 0 then
    raise exception
      'F2 fixtures abortados: faltan usuarios de Auth: %. Cree esos usuarios ficticios antes de cargar fixtures.',
      array_to_string(faltantes, ', ');
  end if;

  raise notice 'F2 fixtures: los tres usuarios de Auth requeridos existen.';
end $$;

insert into public.perfiles (id, nombre_publico, bio, estado_cuenta)
select id, 'Prueba A', 'Perfil ficticio A', 'pendiente_de_activacion'
from auth.users where email = 'a@example.test'
on conflict (id) do nothing;

insert into public.perfiles (id, nombre_publico, bio, estado_cuenta)
select id, 'Prueba B', 'Perfil ficticio B', 'pendiente_de_activacion'
from auth.users where email = 'b@example.test'
on conflict (id) do nothing;

insert into public.perfiles (id, nombre_publico, bio, estado_cuenta)
select id, 'Prueba Admin', 'Perfil ficticio de administracion', 'pendiente_de_activacion'
from auth.users where email = 'admin@example.test'
on conflict (id) do nothing;

insert into public.perfiles_privados
  (usuario_id, nombre_legal, dni, fecha_nacimiento, whatsapp, fl_id, origen)
select id, 'Nombre Legal A', '00000001', date '1990-01-01', '+540000000001', 'FL-900001', 'v2'
from auth.users where email = 'a@example.test'
on conflict (usuario_id) do nothing;

insert into public.perfiles_privados
  (usuario_id, nombre_legal, dni, fecha_nacimiento, whatsapp, fl_id, origen)
select id, 'Nombre Legal B', '00000002', date '1991-02-02', '+540000000002', 'FL-900002', 'v2'
from auth.users where email = 'b@example.test'
on conflict (usuario_id) do nothing;

insert into public.perfiles_privados
  (usuario_id, nombre_legal, dni, fecha_nacimiento, whatsapp, fl_id, origen)
select id, 'Nombre Legal Admin', '00000003', date '1992-03-03', '+540000000003', 'FL-900003', 'v2'
from auth.users where email = 'admin@example.test'
on conflict (usuario_id) do nothing;

insert into public.usuarios_roles (usuario_id, rol_codigo)
select id, 'organizador'
from auth.users where email = 'a@example.test'
on conflict (usuario_id, rol_codigo) do nothing;

insert into public.usuarios_roles (usuario_id, rol_codigo)
select id, 'arbitro'
from auth.users where email = 'b@example.test'
on conflict (usuario_id, rol_codigo) do nothing;

insert into public.usuarios_roles (usuario_id, rol_codigo)
select id, 'admin'
from auth.users where email = 'admin@example.test'
on conflict (usuario_id, rol_codigo) do nothing;

commit;
