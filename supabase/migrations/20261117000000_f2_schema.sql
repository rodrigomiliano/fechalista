-- F2 - esquema base de identidad, perfiles y roles.
-- Sin borrado en cascada. Las politicas y los privilegios se definen en la
-- migracion de seguridad inmediatamente posterior.
-- Solo se usa el proyecto Supabase de pruebas. Sin datos personales reales.

create table public.roles (
  codigo     text primary key,
  nombre     text not null unique,
  es_interno boolean not null default false,
  creado_en  timestamptz not null default now(),
  constraint roles_codigo_formato
    check (codigo ~ '^[a-z][a-z0-9_]{2,31}$')
);

insert into public.roles (codigo, nombre, es_interno) values
  ('arbitro',     'Árbitro',                false),
  ('organizador', 'Organizador',            false),
  ('admin',       'Administración interna', true)
on conflict (codigo) do nothing;

create table public.perfiles (
  id              uuid primary key,
  nombre_publico  text not null,
  bio             text,
  estado_cuenta   text not null default 'pendiente_de_activacion',
  creado_en       timestamptz not null default now(),
  actualizado_en  timestamptz not null default now(),

  constraint perfiles_id_fk
    foreign key (id) references auth.users(id)
    on update restrict on delete restrict,

  constraint perfiles_nombre_publico_largo
    check (char_length(btrim(nombre_publico)) between 2 and 80),
  constraint perfiles_bio_largo
    check (bio is null or char_length(bio) <= 500),
  constraint perfiles_estado_cuenta_valido
    check (estado_cuenta in ('pendiente_de_activacion', 'activo', 'suspendido'))
);

create table public.perfiles_privados (
  usuario_id       uuid primary key,
  nombre_legal     text,
  dni              text,
  fecha_nacimiento date,
  whatsapp         text,
  fl_id            text,
  origen           text not null default 'v2',
  creado_en        timestamptz not null default now(),
  actualizado_en   timestamptz not null default now(),

  constraint perfiles_privados_usuario_fk
    foreign key (usuario_id) references public.perfiles(id)
    on update restrict on delete restrict,

  constraint perfiles_privados_dni_formato
    check (dni is null or dni ~ '^[0-9]{7,9}$'),
  constraint perfiles_privados_whatsapp_formato
    check (whatsapp is null or whatsapp ~ '^\+?[0-9]{8,15}$'),
  constraint perfiles_privados_fl_id_formato
    check (fl_id is null or fl_id ~ '^FL-[0-9]+$'),
  constraint perfiles_privados_origen_valido
    check (origen in ('v2', 'legacy'))
);

-- Sin indice unico de dni en F2: se difiere a F9 tras auditar duplicados historicos.
create unique index perfiles_privados_fl_id_uidx
  on public.perfiles_privados (fl_id) where fl_id is not null;

create table public.usuarios_roles (
  usuario_id   uuid not null,
  rol_codigo   text not null,
  asignado_en  timestamptz not null default now(),
  asignado_por uuid,

  primary key (usuario_id, rol_codigo),

  constraint usuarios_roles_usuario_fk
    foreign key (usuario_id) references public.perfiles(id)
    on update restrict on delete restrict,

  constraint usuarios_roles_rol_fk
    foreign key (rol_codigo) references public.roles(codigo)
    on update restrict on delete restrict,

  constraint usuarios_roles_asignado_por_fk
    foreign key (asignado_por) references public.perfiles(id)
    on update restrict on delete restrict
);

create index usuarios_roles_rol_idx
  on public.usuarios_roles (rol_codigo);
