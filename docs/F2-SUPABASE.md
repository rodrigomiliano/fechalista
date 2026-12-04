# F2 — Infraestructura local de Supabase

> Fase F2 de FechaLista 2.0. Rama: `feat/fechalista-2.0-isolation`, apilada sobre `2af1834`.
> Este documento describe cómo ejecutar lo implementado. No contiene credenciales.

## Alcance incluido

- Migraciones SQL versionadas.
- Tablas: `roles`, `perfiles`, `perfiles_privados`, `usuarios_roles`.
- Constraints, FKs con `RESTRICT`, índices y trigger de `actualizado_en`.
- RLS y políticas aprobadas.
- GRANT/REVOKE por tabla y columna, con limpieza de privilegios preexistentes.
- Scripts de verificación y pruebas con datos ficticios.
- Sin conexión desde Astro, sin UI, sin Auth en la app y sin funciones de negocio.

Fuera de F2: `handle_new_user`, activación/suspensión de cuentas, índice único de DNI, directorio público, asignación de roles, partidos, torneos, postulaciones y calificaciones.

## Archivos creados

```text
supabase/migrations/20261117000000_f2_schema.sql
supabase/migrations/20261117000100_f2_security.sql
supabase/tests/verify_static.mjs
supabase/tests/rls_remote.mjs
supabase/tests/privileges_checks.sql
supabase/tests/fixtures.sql
docs/F2-SUPABASE.md
```

No se creó `supabase/config.toml`. Si se ejecuta `npx supabase@3.2.0 init` y el CLI lo genera, revisarlo y conservarlo sin secretos.

## CLI fijado

Se usa `npx supabase@3.2.0`. No se agregó Supabase a `package.json`.

No se creó ni se modificó ningún proyecto Supabase remoto. La creación del proyecto de pruebas requiere intervención manual.

## Variables de entorno — solo nombres

Públicas:

- `PUBLIC_SUPABASE_URL`
- `PUBLIC_SUPABASE_ANON_KEY`

Secretas, solo para pruebas/operación, nunca en frontend:

- `SUPABASE_SERVICE_ROLE_KEY` — no es usada por los scripts actuales; se documenta por si se necesita administración de usuarios de prueba.
- `SUPABASE_ACCESS_TOKEN`
- `SUPABASE_PROJECT_REF`
- `SUPABASE_DB_URL` o `SUPABASE_DB_PASSWORD`

Variables de usuarios ficticios para `rls_remote.mjs`:

- `F2_TEST_EMAIL_A`, `F2_TEST_PASSWORD_A`
- `F2_TEST_EMAIL_B`, `F2_TEST_PASSWORD_B`
- `F2_TEST_EMAIL_ADMIN`, `F2_TEST_PASSWORD_ADMIN`

No se modifica `.env` ni `.env.example`. Los valores se guardan solo en el entorno local o del sistema de secretos.

## Verificación ejecutable sin Supabase

```powershell
node supabase/tests/verify_static.mjs
```

Comprueba, entre otros puntos:

- las dos migraciones y los archivos de prueba estén presentes;
- las cuatro tablas existan;
- no exista `public.usuarios`;
- no exista borrado en cascada;
- no exista `SECURITY DEFINER` ni `handle_new_user`;
- RLS esté habilitado en las cuatro tablas;
- estén las siete políticas aprobadas;
- no exista filtro público por `estado_cuenta = 'activo'`;
- GRANT/REVOKE por columna coincida con la lista blanca;
- no existan grants de tabla completa;
- no haya secretos en las migraciones.

## Aplicación en el proyecto Supabase de pruebas

Estos pasos requieren el proyecto creado por el usuario y sus credenciales. No fueron ejecutados aquí.

```powershell
npx supabase@3.2.0 link --project-ref <project-ref>
npx supabase@3.2.0 db push --dry-run
npx supabase@3.2.0 db push
```

Después, crear en Supabase Auth los usuarios ficticios:

- `a@example.test` → rol `organizador`
- `b@example.test` → rol `arbitro`
- `admin@example.test` → rol `admin`

Las contraseñas se entregan únicamente por las variables `F2_TEST_PASSWORD_*`.

Luego ejecutar `supabase/tests/fixtures.sql` en el SQL Editor del proyecto de prueba, o con el cliente SQL que se habilite. El script crea los perfiles, datos privados y asignaciones de roles a partir de los emails de Auth. Todos los perfiles quedan en `pendiente_de_activacion`.

## Pruebas que requieren Supabase

```powershell
node supabase/tests/rls_remote.mjs
```

La prueba:

- usa `anon` sin `Authorization` para el catálogo de roles y las denegaciones;
- inicia sesión con los tres usuarios ficticios;
- verifica acceso propio y ajeno en `perfiles`, `perfiles_privados` y `usuarios_roles`;
- verifica que `admin` vea la fila `admin` del catálogo pero no datos privados ajenos;
- verifica columnas denegadas: `roles.es_interno`, `perfiles_privados.fl_id`;
- verifica que un usuario no pueda asignarse `admin`, cambiar `estado_cuenta` ni escribir `actualizado_en`;
- verifica que el trigger actualice `actualizado_en` en `perfiles` tras un `UPDATE` permitido.

Si faltan variables de entorno, el script informa `SKIP` y no simula resultados.

## Verificación SQL de privilegios efectivos

Ejecutar `supabase/tests/privileges_checks.sql` contra el proyecto de pruebas. Incluye:

- RLS limitado a las cuatro tablas de F2;
- políticas instaladas;
- privilegios a nivel de tabla;
- privilegios declarados por columna;
- membresías directas y transitivas;
- privilegios heredados por la cadena de memberships;
- privilegios efectivos con `has_table_privilege` y `has_column_privilege`;
- `PUBLIC`, permisos de función y `USAGE` de schema;
- ausencia de `CASCADE` y del índice único de DNI.

## Reversión

No se incluyen migraciones `down`. Para reverificar desde cero, usar un proyecto de prueba descartable o un reset autorizado del proyecto de pruebas. Nunca ejecutar una reversión contra producción.

## Regresión 1.x

F2 no modifica `src/`, `astro.config.mjs`, `netlify.toml`, `public/_redirects`, `package.json`, `.gitignore` ni `.env.example`. Antes de proponer commits deben ejecutarse:

```powershell
npm run build
npm run check
```

También debe verificarse que `dist/app/index.html` siga idéntico al de F1 y que los 44 artefactos de 1.x conserven sus hashes.

## Estado de ejecución local

Ejecutado sin credenciales:

- `node supabase/tests/verify_static.mjs` → 51/51 verificaciones OK.
- `node --check` en los dos scripts `.mjs` → OK.
- `node supabase/tests/rls_remote.mjs` → `SKIP` por falta de variables; no se simularon resultados.
- `npm run build` → exit `0`, 8 páginas generadas.
- `npm run check` → exit `0`, 0 errores, 0 warnings, 1 hint preexistente.
- Comparación SHA-256 de `dist/` contra el manifest de 44 archivos de `docs/F1-LINEA-BASE.md` → 44/44 idénticos. Único archivo adicional: `app/index.html` (5556 bytes, `1FC038FDC06E6BB5BA000B35E3E942F82C8CFBDBA59CD814D5144065064A4900`), idéntico al cierre de F1.

Pendiente por requerir proyecto Supabase y credenciales:

- `npx supabase@3.2.0 link`;
- `db push --dry-run`;
- `db push`;
- creación de usuarios de Auth;
- aplicación de `fixtures.sql`;
- `rls_remote.mjs`;
- `privileges_checks.sql`.
