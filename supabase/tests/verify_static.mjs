import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..', '..');

const schemaPath = path.join(root, 'supabase', 'migrations', '20261117000000_f2_schema.sql');
const securityPath = path.join(root, 'supabase', 'migrations', '20261117000100_f2_security.sql');
const related = [
  path.join(root, 'supabase', 'tests', 'rls_remote.mjs'),
  path.join(root, 'supabase', 'tests', 'privileges_checks.sql'),
  path.join(root, 'supabase', 'tests', 'fixtures.sql'),
  path.join(root, 'docs', 'F2-SUPABASE.md')
];

const results = [];
function check(name, condition, detail = '') {
  results.push({ name, ok: Boolean(condition), detail });
}
function count(text, regex) {
  return (text.match(regex) ?? []).length;
}

const migrationsPresent = fs.existsSync(schemaPath) && fs.existsSync(securityPath);
check('migraciones F2 presentes', migrationsPresent);

const schema = migrationsPresent ? fs.readFileSync(schemaPath, 'utf8') : '';
const security = migrationsPresent ? fs.readFileSync(securityPath, 'utf8') : '';
const sql = `${schema}\n${security}`;

for (const table of ['roles', 'perfiles', 'perfiles_privados', 'usuarios_roles']) {
  check(`tabla public.${table}`, new RegExp(`\\bcreate\\s+table\\s+public\\.${table}\\b`, 'i').test(sql));
}

check('no se crea public.usuarios', !/\bcreate\s+table\s+public\.usuarios\b/i.test(sql));
check('sin borrado en cascada', !/\bon\s+(delete|update)\s+cascade\b/i.test(sql));
check('sin funciones con privilegios elevados', !/\bsecurity\s+definer\b/i.test(sql));
check('sin trigger de Alta de Auth', !/handle_new_user/i.test(sql));
check('sin rol de base de datos creado', !/\bcreate\s+(role|user)\s+/i.test(sql));
check('sin escritura de estado de cuenta', !/\bset\s+estado_cuenta\b/i.test(sql));
check('sin filtro publico por estado activo', !/estado_cuenta\s*=\s*'activo'/i.test(sql));

check(
  'sin indice unico de dni en F2',
  !/create\s+unique\s+index[^\n;]*\bdni\b/i.test(sql)
);
check(
  'indice unico de fl_id presente',
  /create\s+unique\s+index\s+perfiles_privados_fl_id_uidx/i.test(sql)
);

check('RLS habilitado en cuatro tablas', count(security, /alter\s+table\s+public\.\w+\s+enable\s+row\s+level\s+security/gi) === 4);

const policies = [
  'roles_select_publico',
  'roles_select_admin',
  'perfiles_select_propio',
  'perfiles_update_propio',
  'perfiles_privados_select_propio',
  'perfiles_privados_update_propio',
  'usuarios_roles_select_propios'
];
for (const policy of policies) {
  check(`politica ${policy}`, security.includes(`create policy ${policy} on`));
}

check('politica roles_select_admin usa EXISTS sobre usuarios_roles', /roles_select_admin[\s\S]*?from\s+public\.usuarios_roles[\s\S]*?rol_codigo\s*=\s*'admin'/i.test(security));
check('perfiles: sin politica para anon', !/create\s+policy\s+perfiles_select_anon\b/i.test(security));
check('perfiles: RLS propio por id', /perfiles_select_propio[\s\S]*?id\s*=\s*\(select auth\.uid\(\)\)/i.test(security));
check('sin politicas de insercion o borrado para clientes', !/create\s+policy[\s\S]{0,160}?\bfor\s+(insert|delete)\b/i.test(security));

check('revocacion de tabla completa', /revoke\s+all\s+on\s+table[\s\S]*?public\.usuarios_roles[\s\S]*?from\s+PUBLIC,\s*anon,\s*authenticated/i.test(security));
for (const table of ['roles', 'perfiles', 'perfiles_privados', 'usuarios_roles']) {
  check(
    `revocacion por columna en ${table}`,
    new RegExp(`on\\s+table\\s+public\\.${table}\\s+from\\s+PUBLIC,\\s*anon,\\s*authenticated`, 'i').test(security)
  );
}

const grants = [
  'grant select (codigo, nombre) on public.roles to anon, authenticated;',
  'grant select (id, nombre_publico, bio, estado_cuenta, creado_en, actualizado_en) on public.perfiles to authenticated;',
  'grant update (nombre_publico, bio) on public.perfiles to authenticated;',
  'grant select (usuario_id, nombre_legal, dni, fecha_nacimiento, whatsapp) on public.perfiles_privados to authenticated;',
  'grant update (nombre_legal, dni, fecha_nacimiento, whatsapp) on public.perfiles_privados to authenticated;',
  'grant select (usuario_id, rol_codigo, asignado_en) on public.usuarios_roles to authenticated;'
];
for (const grant of grants) {
  check(`grant: ${grant.slice(0, 58)}...`, sql.includes(grant));
}

check(
  'sin grants de tabla completa',
  !/\bgrant\s+(select|insert|update|delete|all)\s+on\s+(table\s+)?public\.(roles|perfiles|perfiles_privados|usuarios_roles)\b/i.test(sql)
);

check('trigger con seguridad de invocador', /\bsecurity\s+invoker\b/i.test(security));
check('search_path vacio en funcion', /set\s+search_path\s*=\s*''/i.test(security));
check('timestamp usando reloj de base', /pg_catalog\.clock_timestamp\(\)/i.test(security));
check('funcion de trigger no ejecutable por clientes', /revoke\s+all\s+on\s+function\s+public\.set_actualizado_en\(\)\s+from\s+PUBLIC,\s*anon,\s*authenticated/i.test(security));
check('sin funcion tiene_rol', !/\btiene_rol\b/i.test(sql));

check('sin secretos en migraciones', !/sb_secret_|sb_publishable_|SUPABASE_SERVICE_ROLE_KEY\s*=|eyJ[A-Za-z0-9_-]{20,}/i.test(sql));

for (const file of related) {
  check(`archivo presente: ${path.relative(root, file)}`, fs.existsSync(file));
}

const privilegesFile = related[1];
if (fs.existsSync(privilegesFile)) {
  const privileges = fs.readFileSync(privilegesFile, 'utf8');
  check('verificacion de privilegios con memberships transitivas', /with\s+recursive/i.test(privileges));
  check('verificacion con has_table_privilege', /has_table_privilege/i.test(privileges));
  check('verificacion con has_column_privilege', /has_column_privilege/i.test(privileges));
}

const failed = results.filter((r) => !r.ok);
for (const r of results) {
  console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}${r.detail ? ` — ${r.detail}` : ''}`);
}

console.log('');
console.log(`Resultado: ${results.length - failed.length}/${results.length} verificaciones estaticas OK.`);

if (failed.length > 0) {
  process.exitCode = 1;
}
