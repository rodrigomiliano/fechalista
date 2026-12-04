// Pruebas RLS contra el proyecto Supabase de pruebas.
// No crea usuarios ni escribe datos de prueba: requiere que fixtures.sql ya
// haya sido aplicado y que los usuarios ficticios de Auth existan.
// Sin credenciales en el repositorio: todo se lee de variables de entorno.

const url = (process.env.PUBLIC_SUPABASE_URL ?? '').replace(/\/$/, '');
const anonKey = process.env.PUBLIC_SUPABASE_ANON_KEY ?? '';

if (!url || !anonKey) {
  console.log('SKIP  Faltan PUBLIC_SUPABASE_URL y/o PUBLIC_SUPABASE_ANON_KEY.');
  console.log('      Esta prueba requiere el proyecto Supabase de pruebas. No se simularon resultados.');
  process.exit(0);
}

const users = [
  ['A', 'F2_TEST_EMAIL_A', 'F2_TEST_PASSWORD_A'],
  ['B', 'F2_TEST_EMAIL_B', 'F2_TEST_PASSWORD_B'],
  ['ADMIN', 'F2_TEST_EMAIL_ADMIN', 'F2_TEST_PASSWORD_ADMIN']
];

const headers = (token) => ({
  apikey: anonKey,
  'Content-Type': 'application/json',
  // Con return=representation un 2xx de INSERT/PATCH trae las filas afectadas.
  // Sin cuerpo no se puede distinguir "0 filas por RLS" de "fallo silencioso".
  Prefer: 'return=representation',
  ...(token ? { Authorization: `Bearer ${token}` } : {})
});

async function request(path, { token, method = 'GET', body } = {}) {
  const response = await fetch(`${url}${path}`, {
    method,
    headers: headers(token),
    body: body === undefined ? undefined : JSON.stringify(body)
  });

  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  return { status: response.status, data };
}

function assert(name, condition, detail = '') {
  console.log(`${condition ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
  if (!condition) process.exitCode = 1;
}

// Clasifica la respuesta para no confundir una denegacion HTTP con una
// operacion filtrada por RLS que devuelve cero filas.
// - http-denied: status >= 400, el servidor rechazo la peticion.
// - rls-zero-rows: 2xx con arreglo vacio, RLS filtro la fila; no hubo efecto.
// - rows-affected: 2xx con filas, la operacion SI afecto datos.
// - sin-resultado-verificable: 2xx sin cuerpo interpretable; inconcluso.
function outcome(result) {
  if (result.status >= 400) return 'http-denied';
  if (Array.isArray(result.data)) {
    return result.data.length === 0 ? 'rls-zero-rows' : 'rows-affected';
  }
  return 'sin-resultado-verificable';
}

// Para lecturas negativas no hay lectura posterior de respaldo: solo se
// acepta denegacion HTTP o cero filas por RLS. Un 2xx con filas siempre falla.
function assertDeniedOrEmpty(name, result, detail = '') {
  const o = outcome(result);
  assert(
    `${name} [${o}]`,
    o === 'http-denied' || o === 'rls-zero-rows',
    `status=${result.status}${detail ? `, ${detail}` : ''}`
  );
}

// Para escrituras negativas la prueba decisiva es el dato efectivo leido
// despues con un token que pueda ver la fila (el propio dueño). Un 2xx con
// filas afectadas nunca se acepta, aunque la lectura posterior este intacta.
function assertNoWriteEffect(name, result, unchanged, detail = '') {
  const o = outcome(result);
  const ok = o !== 'rows-affected' && unchanged === true;
  assert(
    `${name} [respuesta=${o}, dato efectivo inalterado=${unchanged}]`,
    ok,
    `status=${result.status}${detail ? `, ${detail}` : ''}`
  );
}

function codes(result) {
  return Array.isArray(result.data) ? result.data.map((row) => row.codigo).sort() : [];
}

async function field(token, table, idColumn, id, fieldName) {
  const result = await request(
    `/rest/v1/${table}?select=${fieldName}&${idColumn}=eq.${encodeURIComponent(id)}`,
    { token }
  );
  return Array.isArray(result.data) ? (result.data[0]?.[fieldName] ?? null) : null;
}

async function roleCodes(token, userId) {
  const result = await request(
    `/rest/v1/usuarios_roles?select=rol_codigo&usuario_id=eq.${encodeURIComponent(userId)}&order=rol_codigo`,
    { token }
  );
  return Array.isArray(result.data) ? result.data.map((row) => row.rol_codigo).sort() : null;
}

async function login(emailVar, passwordVar) {
  const email = process.env[emailVar];
  const password = process.env[passwordVar];
  if (!email || !password) return null;

  const response = await fetch(`${url}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: { apikey: anonKey, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password })
  });

  if (!response.ok) {
    throw new Error(`No se pudo autenticar ${emailVar}: HTTP ${response.status}`);
  }

  const json = await response.json();
  return json.access_token;
}

async function uid(token) {
  const response = await fetch(`${url}/auth/v1/user`, {
    method: 'GET',
    headers: headers(token)
  });
  if (!response.ok) throw new Error(`No se pudo leer auth/v1/user: HTTP ${response.status}`);
  const json = await response.json();
  return json.id;
}

async function run() {
  console.log(`RLS remoto: ${url}`);
  console.log('Nota: anon se prueba sin Authorization. Los resultados no se simulan.');
  console.log('Nota: todo 2xx se clasifica por su cuerpo; una escritura solo se acepta');
  console.log('      si se verifico el dato efectivo con una lectura posterior.');

  // --- anon ---
  const publicRoles = await request('/rest/v1/roles?select=codigo,nombre&order=codigo');
  assert(
    'anon ve solo roles publicos',
    publicRoles.status === 200 && JSON.stringify(codes(publicRoles)) === JSON.stringify(['arbitro', 'organizador']),
    `status=${publicRoles.status}, codes=${JSON.stringify(codes(publicRoles))}`
  );

  assertDeniedOrEmpty(
    'anon no ve fila admin',
    await request('/rest/v1/roles?select=codigo&codigo=eq.admin')
  );
  assertDeniedOrEmpty('anon sin acceso a perfiles', await request('/rest/v1/perfiles?select=id'));
  assertDeniedOrEmpty('anon sin acceso a perfiles_privados', await request('/rest/v1/perfiles_privados?select=usuario_id'));
  assertDeniedOrEmpty('anon sin acceso a usuarios_roles', await request('/rest/v1/usuarios_roles?select=usuario_id'));

  // --- autenticacion de los tres usuarios ficticios ---
  const tokens = {};
  for (const [label, emailVar, passwordVar] of users) {
    tokens[label] = await login(emailVar, passwordVar);
    if (!tokens[label]) {
      console.log(`SKIP  Usuario ${label}: faltan ${emailVar}/${passwordVar}.`);
    }
  }

  if (!tokens.A || !tokens.B || !tokens.ADMIN) {
    console.log('SKIP  Bloque autenticado incompleto. Se requieren los tres usuarios ficticios.');
    console.log('      No se simularon resultados.');
    return;
  }

  const idA = await uid(tokens.A);
  const idB = await uid(tokens.B);

  // --- lecturas propias y ajenas ---
  const ownProfile = await request(
    `/rest/v1/perfiles?select=id,nombre_publico,bio,estado_cuenta,creado_en,actualizado_en&id=eq.${encodeURIComponent(idA)}`,
    { token: tokens.A }
  );
  assert('A lee su perfil', ownProfile.status === 200 && ownProfile.data?.length === 1, `status=${ownProfile.status}`);

  assertDeniedOrEmpty(
    'A no lee perfil de B',
    await request(`/rest/v1/perfiles?select=id&id=eq.${encodeURIComponent(idB)}`, { token: tokens.A })
  );

  const ownPrivate = await request(
    `/rest/v1/perfiles_privados?select=usuario_id,nombre_legal,dni,fecha_nacimiento,whatsapp&usuario_id=eq.${encodeURIComponent(idA)}`,
    { token: tokens.A }
  );
  assert('A lee sus datos privados', ownPrivate.status === 200 && ownPrivate.data?.length === 1, `status=${ownPrivate.status}`);

  assertDeniedOrEmpty(
    'A no lee datos privados de B',
    await request(`/rest/v1/perfiles_privados?select=usuario_id&usuario_id=eq.${encodeURIComponent(idB)}`, { token: tokens.A })
  );

  assert('A lee sus roles', (await request(
    `/rest/v1/usuarios_roles?select=usuario_id,rol_codigo,asignado_en&usuario_id=eq.${encodeURIComponent(idA)}`,
    { token: tokens.A }
  )).status === 200);

  assertDeniedOrEmpty(
    'A no lee roles de B',
    await request(`/rest/v1/usuarios_roles?select=usuario_id&usuario_id=eq.${encodeURIComponent(idB)}`, { token: tokens.A })
  );

  assertDeniedOrEmpty(
    'A no lee columna interna de roles',
    await request('/rest/v1/roles?select=es_interno', { token: tokens.A })
  );
  assertDeniedOrEmpty(
    'A no lee fl_id',
    await request(`/rest/v1/perfiles_privados?select=fl_id&usuario_id=eq.${encodeURIComponent(idA)}`, { token: tokens.A })
  );

  // --- escritura propia permitida, con verificacion efectiva ---
  const before = Array.isArray(ownProfile.data) ? ownProfile.data[0]?.actualizado_en : null;
  const updateOk = await request(`/rest/v1/perfiles?id=eq.${encodeURIComponent(idA)}`, {
    token: tokens.A,
    method: 'PATCH',
    body: { nombre_publico: 'Prueba A actualizada' }
  });
  const updateOutcome = outcome(updateOk);
  const valueOk = Array.isArray(updateOk.data) && updateOk.data[0]?.nombre_publico === 'Prueba A actualizada';
  assert(
    `A actualiza su nombre_publico [${updateOutcome}]`,
    updateOutcome === 'rows-affected' && valueOk,
    `status=${updateOk.status}, cuerpo=${JSON.stringify(updateOk.data)}`
  );

  const afterRead = await request(
    `/rest/v1/perfiles?select=nombre_publico,actualizado_en&id=eq.${encodeURIComponent(idA)}`,
    { token: tokens.A }
  );
  const after = afterRead.data?.[0]?.actualizado_en;
  assert(
    'trigger actualizo actualizado_en',
    afterRead.data?.[0]?.nombre_publico === 'Prueba A actualizada' &&
      Boolean(before && after && before !== after),
    `${before} -> ${after}`
  );

  // --- NEGATIVA: A intenta modificar el perfil de B ---
  const bNombreBefore = await field(tokens.B, 'perfiles', 'id', idB, 'nombre_publico');
  assert('B puede ver su nombre_publico antes del intento', bNombreBefore !== null, `valor=${bNombreBefore}`);
  const aPatchesB = await request(`/rest/v1/perfiles?id=eq.${encodeURIComponent(idB)}`, {
    token: tokens.A,
    method: 'PATCH',
    body: { nombre_publico: 'INTENTO_A_SOBRE_B' }
  });
  const bNombreAfter = await field(tokens.B, 'perfiles', 'id', idB, 'nombre_publico');
  assertNoWriteEffect(
    'A no modifica el perfil de B',
    aPatchesB,
    bNombreBefore !== null && bNombreAfter === bNombreBefore,
    `antes=${bNombreBefore}, despues=${bNombreAfter}`
  );

  // --- NEGATIVA: A intenta modificar los datos privados de B ---
  const bLegalBefore = await field(tokens.B, 'perfiles_privados', 'usuario_id', idB, 'nombre_legal');
  assert('B puede ver su nombre_legal antes del intento', bLegalBefore !== null, `valor=${bLegalBefore}`);
  const aPatchesBPrivado = await request(`/rest/v1/perfiles_privados?usuario_id=eq.${encodeURIComponent(idB)}`, {
    token: tokens.A,
    method: 'PATCH',
    body: { nombre_legal: 'INTENTO_A_SOBRE_B' }
  });
  const bLegalAfter = await field(tokens.B, 'perfiles_privados', 'usuario_id', idB, 'nombre_legal');
  assertNoWriteEffect(
    'A no modifica datos privados de B',
    aPatchesBPrivado,
    bLegalBefore !== null && bLegalAfter === bLegalBefore,
    `antes=${bLegalBefore}, despues=${bLegalAfter}`
  );

  // --- NEGATIVA: A intenta modificar una asignacion de rol ---
  const bRolesBefore = await roleCodes(tokens.B, idB);
  assert('B tiene rol arbitro antes del intento', Array.isArray(bRolesBefore) && bRolesBefore.includes('arbitro'), `roles=${JSON.stringify(bRolesBefore)}`);
  const aPatchesRolB = await request(
    `/rest/v1/usuarios_roles?usuario_id=eq.${encodeURIComponent(idB)}&rol_codigo=eq.arbitro`,
    { token: tokens.A, method: 'PATCH', body: { rol_codigo: 'admin' } }
  );
  const bRolesAfter = await roleCodes(tokens.B, idB);
  assertNoWriteEffect(
    'A no modifica la asignacion de rol de B',
    aPatchesRolB,
    bRolesBefore !== null && JSON.stringify(bRolesAfter) === JSON.stringify(bRolesBefore),
    `antes=${JSON.stringify(bRolesBefore)}, despues=${JSON.stringify(bRolesAfter)}`
  );

  const aRolesBefore = await roleCodes(tokens.A, idA);
  assert('A tiene rol organizador antes del intento', Array.isArray(aRolesBefore) && aRolesBefore.includes('organizador'), `roles=${JSON.stringify(aRolesBefore)}`);
  const aPatchesOwnRol = await request(
    `/rest/v1/usuarios_roles?usuario_id=eq.${encodeURIComponent(idA)}&rol_codigo=eq.organizador`,
    { token: tokens.A, method: 'PATCH', body: { rol_codigo: 'admin' } }
  );
  const aRolesAfter = await roleCodes(tokens.A, idA);
  assertNoWriteEffect(
    'A no modifica su propia asignacion de rol',
    aPatchesOwnRol,
    aRolesBefore !== null && JSON.stringify(aRolesAfter) === JSON.stringify(aRolesBefore),
    `antes=${JSON.stringify(aRolesBefore)}, despues=${JSON.stringify(aRolesAfter)}`
  );

  // --- NEGATIVA: A intenta consultar la fila admin del catalogo ---
  const aAdminRole = await request('/rest/v1/roles?select=codigo,nombre&codigo=eq.admin', { token: tokens.A });
  const aAdminOutcome = outcome(aAdminRole);
  const aAdminLeaked = Array.isArray(aAdminRole.data) && aAdminRole.data.some((row) => row.codigo === 'admin');
  assert(
    `A no consulta la fila admin del catalogo [${aAdminOutcome}]`,
    (aAdminOutcome === 'http-denied' || aAdminOutcome === 'rls-zero-rows') && !aAdminLeaked,
    `status=${aAdminRole.status}, cuerpo=${JSON.stringify(aAdminRole.data)}`
  );

  // --- NEGATIVAS: campos protegidos en el propio perfil ---
  const estadoBefore = await field(tokens.A, 'perfiles', 'id', idA, 'estado_cuenta');
  const updateEstado = await request(`/rest/v1/perfiles?id=eq.${encodeURIComponent(idA)}`, {
    token: tokens.A,
    method: 'PATCH',
    body: { estado_cuenta: 'activo' }
  });
  const estadoAfter = await field(tokens.A, 'perfiles', 'id', idA, 'estado_cuenta');
  assertNoWriteEffect(
    'A no puede cambiar estado_cuenta',
    updateEstado,
    estadoBefore !== null && estadoAfter === estadoBefore,
    `antes=${estadoBefore}, despues=${estadoAfter}`
  );

  const tsBefore = await field(tokens.A, 'perfiles', 'id', idA, 'actualizado_en');
  const injectedTs = '2099-01-01T00:00:00.000Z';
  const updateTimestamp = await request(`/rest/v1/perfiles?id=eq.${encodeURIComponent(idA)}`, {
    token: tokens.A,
    method: 'PATCH',
    body: { actualizado_en: injectedTs }
  });
  const tsAfter = await field(tokens.A, 'perfiles', 'id', idA, 'actualizado_en');
  assertNoWriteEffect(
    'A no puede escribir actualizado_en',
    updateTimestamp,
    tsBefore !== null && tsAfter === tsBefore,
    `antes=${tsBefore}, despues=${tsAfter}, inyectado=${injectedTs}`
  );

  const rolesBeforeSelf = await roleCodes(tokens.A, idA);
  const selfAssign = await request('/rest/v1/usuarios_roles', {
    token: tokens.A,
    method: 'POST',
    body: { usuario_id: idA, rol_codigo: 'admin', asignado_en: new Date().toISOString() }
  });
  const rolesAfterSelf = await roleCodes(tokens.A, idA);
  assertNoWriteEffect(
    'A no puede asignarse admin',
    selfAssign,
    rolesBeforeSelf !== null && JSON.stringify(rolesAfterSelf) === JSON.stringify(rolesBeforeSelf) &&
      !rolesAfterSelf.includes('admin'),
    `antes=${JSON.stringify(rolesBeforeSelf)}, despues=${JSON.stringify(rolesAfterSelf)}`
  );

  // --- admin F2 ve el catalogo, pero no datos ajenos ni escribe ---

  const adminRoles = await request('/rest/v1/roles?select=codigo&order=codigo', { token: tokens.ADMIN });
  assert(
    'admin ve la fila admin del catalogo',
    adminRoles.status === 200 && codes(adminRoles).includes('admin'),
    `status=${adminRoles.status}, codes=${JSON.stringify(codes(adminRoles))}`
  );

  assertDeniedOrEmpty(
    'admin F2 no ve privados de B',
    await request(`/rest/v1/perfiles_privados?select=usuario_id&usuario_id=eq.${encodeURIComponent(idB)}`, { token: tokens.ADMIN })
  );
  assertDeniedOrEmpty(
    'admin F2 no ve perfil de B',
    await request(`/rest/v1/perfiles?select=id&id=eq.${encodeURIComponent(idB)}`, { token: tokens.ADMIN })
  );
  assertDeniedOrEmpty(
    'admin tampoco lee columna interna',
    await request('/rest/v1/roles?select=es_interno', { token: tokens.ADMIN })
  );

  // --- NEGATIVA: ADMIN intenta modificar el perfil de B ---
  const bNombreBeforeAdmin = await field(tokens.B, 'perfiles', 'id', idB, 'nombre_publico');
  assert('B puede ver su nombre_publico antes del intento ADMIN', bNombreBeforeAdmin !== null, `valor=${bNombreBeforeAdmin}`);
  const adminPatchesB = await request(`/rest/v1/perfiles?id=eq.${encodeURIComponent(idB)}`, {
    token: tokens.ADMIN,
    method: 'PATCH',
    body: { nombre_publico: 'INTENTO_ADMIN_SOBRE_B' }
  });
  const bNombreAfterAdmin = await field(tokens.B, 'perfiles', 'id', idB, 'nombre_publico');
  assertNoWriteEffect(
    'admin no modifica el perfil de B',
    adminPatchesB,
    bNombreBeforeAdmin !== null && bNombreAfterAdmin === bNombreBeforeAdmin,
    `antes=${bNombreBeforeAdmin}, despues=${bNombreAfterAdmin}`
  );

  console.log('');
  console.log('Fin del bloque remoto. Las pruebas de privilegios efectivos y memberships');
  console.log('deben ejecutarse ademas con supabase/tests/privileges_checks.sql.');
}

run().catch((error) => {
  console.error(`ERROR  ${error.message}`);
  process.exitCode = 1;
});
