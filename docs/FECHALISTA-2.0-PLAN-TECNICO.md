# FechaLista 2.0 — Plan técnico

> Documento vivo. Versión 0.2 (04/11/2026).
> Fuente de requisitos: decisiones funcionales aprobadas por el dueño de producto.
> Este documento **no** describe implementación existente: a la fecha no hay código de 2.0.
> Todo lo marcado como "verificado" fue leído del repositorio en la revisión del 04/11/2026; la sección 2 conserva las decisiones aprobadas el 18/10/2026.

---

## 0. Qué contiene y qué no

Contiene:

1. Estado del repositorio al momento de escribir el plan.
2. Las 12 decisiones funcionales aprobadas, con implicación técnica y criterio de aceptación.
3. Criterios de aceptación globales de 2.0.
4. Estrategia de aislamiento entre 1.x y 2.0 (`/app` vs despliegue independiente).
5. Roadmap por fases con alcance acotado, pruebas y gate de salida.
6. Checklist de regresión de 1.0/1.5.
7. Variables de entorno (sin valores).
8. Reglas Git para el trabajo de 2.0.
9. Decisiones pendientes y riesgos abiertos.

No contiene: esquema SQL, migraciones, código de componentes, dependencias nuevas, ni carpetas de 2.0.

---

## 1. Estado del repositorio (verificado)

### 1.1 Git

| Dato | Valor |
|---|---|
| Rama | `main` en `7008b2a` (sin adelantos/rezagos respecto de `origin/main`); rama `arbitra` en `5e0868a`, 1 commit adelante de `main`, sin fusionar |
| Remoto | `https://github.com/rodrigomiliano/fechalista.git` |
| Commits | 5 en `main`: `61b3ea3` Creación 1.0 · `6621e1c` propuesta con códigos cortos · `dd56333` fix id correlativo (= `v1.5`) · `d79fdbe` 2 torneos + fix de registro · `7008b2a` logos y textos. `5e0868a` está solo en `arbitra` |
| Ramas / tags / stash | `main` y `arbitra`; tag anotado `v1.5` → `dd56333`; ningún stash |
| README | No existe |
| Tests / CI | No existen (`package.json` sin runner; sin `.github/`) |
| Staged (al revisar) | Nada |
| Modificado (unstaged) | Nada |
| `package-lock.json` | Limpio en `main`; el refresh de flags está en `5e0868a` (`arbitra`) |
| Untracked sin ignorar (al revisar) | `docs/FECHALISTA-2.0-PLAN-TECNICO.md` (idéntico al commiteado en `arbitra`) |
| Ignorado | `node_modules/` |
| `.env` real | No existe en el working tree (solo `.env.example` tracked, con placeholders) |

**Nota sobre la primera revisión:** en mi informe inicial afirmé que existía `docs/FECHALISTA-2.0-PLAN-TECNICO.md`, que había archivos untracked (`.cursor/`, `.vscode/`, `.DS_Store`) y "cambios de 1.5 sin respaldar". Ninguna de esas tres afirmaciones era correcta en la revisión del 18/10/2026: `docs/` no existía entonces, no había archivos de ese tipo y el árbol de trabajo estaba prácticamente limpio. Este documento reemplaza ese informe. En la revisión del 04/11/2026 el plan existe como untracked en `main` y su contenido coincide con el commiteado en `arbitra`.

### 1.2 Análisis de `package-lock.json` (sin cambios pendientes en `main`)

`main` tiene `package-lock.json` limpio: no hay cambios staged ni unstaged. El refresh de flags que se describe a continuación quedó incluido en `5e0868a` (rama `arbitra`), no en `main`.

- Cero paquetes agregados o eliminados (cero líneas `node_modules/` con `+`/`-`).
- Cero cambios de `"version"`.
- Los 26 renglones eliminados son `"devOptional": true`; los altas son `"dev": true` y `"peer": true`.
- Conclusión: es el reescritura de flags que hace un npm moderno al regenerar el árbol. **No cambia ninguna dependencia.** No hay que crear un commit de lockfile en `main`; si se preserva `arbitra`, conviene separar ese refresh en un commit propio.

### 1.3 Hechos técnicos que sostienen la decisión de aislamiento

| Archivo | Hallazgo |
|---|---|
| `astro.config.mjs` | 5 líneas: `output: "static"`, `site: "https://fechalista.com.ar"`. Sin `base`, sin integraciones, sin adapter. |
| `package.json` | Astro `^5.0.0`; scripts `dev/build/preview/check`. Única dependencia runtime: `astro`. |
| `netlify.toml` | build `npm run build`, publish `dist`, functions `netlify/functions`. Tres redirects, **todos prefijo-específicos, ninguno catch-all**: `/api/*` → functions (200), `/admin/arbitros/*` → `/admin/arbitro` (200), `/propuesta/*` → `/propuesta` (200). Headers con scope exacto en `/admin`, `/admin/*`, `/api/admin-arbitros`, `/propuesta*`. |
| `public/_redirects` | Solo 2 reglas: `/api/*` y `/propuesta/*`. **Le falta `/admin/arbitros/*`** (discrepancia con `netlify.toml`, ver §10). |
| `src/pages/` | 7 páginas: `/`, `/admin`, `/admin/arbitro`, `/propuesta`, `/registro-arbitro`, `/terminos-y-condiciones`, `/politica-de-privacidad`. |
| `netlify/functions/` | 4 funciones v2 (`export default async function handler(request)`): `propuesta` (GET/HEAD), `admin-arbitros` (GET/HEAD + `x-admin-key` o `?clave`), `admin-propuestas` (POST + misma clave), `registro` (POST, honeypot, foto ≤ 5 MB, JPG/PNG/WEBP). Comparten `_lib/{appsscript,arbitros,propuestas}.mjs`. |
| Fetches del front | 100% client-side contra `/api/*` (`admin.astro`, `admin/arbitro.astro`, `propuesta.astro`, `registro-arbitro.astro`). No hay fetch en frontmatter: el build **no** depende de red ni de datos. |
| Env usada hoy | Solo server-side en funciones: `APPS_SCRIPT_URL`, `APPS_SCRIPT_TOKEN`, `ADMIN_KEY`, `FECHA_LISTA_WHATSAPP` (+ `URL` de Netlify). Cero `import.meta.env` en `src/` → no hay env pública embebida en el build actualmente. |
| `sessionStorage` 1.x | `fechalista.admin.clave`, `fechalista.admin.privados`. Namespaced; no colisiona con las claves `sb-<ref>-auth-token` de Supabase. |
| `tsconfig.json` | `astro/tsconfigs/strict`, `include: ["**/*"]`, `exclude: ["dist"]` → cualquier TS nuevo de 2.0 entra a `astro check`. |
| `gas/Code.gs` | ≈25 KB, fuente de datos de 1.x; valida `APPS_SCRIPT_TOKEN` desde properties. Es la capa operativa de 1.x: **no se toca** por 2.0 (su último cambio es `d79fdbe`, posterior a `v1.5`). |
| Secretos / datos personales en tracked | No hay. `.env.example` solo placeholders; `src/config.ts` trae WhatsApp y email **públicos** de contacto de FechaLista (ya publicados en el sitio). |

### 1.4 Identificación de "1.5"

Confirmado: `v1.5` es el tag anotado que apunta a `dd56333` (`fix error id correlativo`), creado el 04/11/2026 y aún sin push. `main` está en `7008b2a`; `d79fdbe` y `7008b2a` son cambios posteriores de la línea 1.x y no forman parte de `v1.5`. `package.json` sigue en `1.0.0`, por lo que el tag es la referencia de versión.

---

## 2. Decisiones funcionales aprobadas

Formato: **Regla** → **Implicación técnica** → **Criterio de aceptación**.

### D1 — Historial previo
- **Regla:** conservar los datos históricos de los árbitros, distinguirlos claramente de partidos/asistencias/calificaciones generados dentro de 2.0, y no presentar datos previos como verificados sin evidencia suficiente.
- **Implicación:** campo de origen (`legacy` | `v2`) en todas las entidades importadas; `import_batch_id`, `imported_at` en cada registro importado; los legados quedan con `verificacion = sin_datos` **por defecto**; una marca de verificado exige registro (`verificado_por`, `verificado_en`, `tipo_evidencia`); listados y fichas muestran el origen de forma explícita.
- **CA:** un registro importado nunca aparece con insignia de verificado salvo que exista el registro de verificación; la UI diferencia "histórico" de "generado en 2.0"; la fuente original queda intacta.

### D2 — Verificación gradual
- **Regla:** validación por etapas de identidad, datos de contacto y credenciales profesionales. Las insignias deben indicar qué fue verificado realmente. No exigir título formal indiscriminadamente.
- **Implicación:** tabla de verificaciones independientes (`tipo`, `estado`, `evidencia`, `verificado_por`, `verificado_en`); las insignias se **derivan** de esos registros y no se editablean a mano; la credencial/título es un campo opcional con estados `no_aplica` / `no_disponible` / `verificado`; el alta y la asignabilidad no dependen del título.
- **CA:** ninguna insignia se muestra sin registro que la respalde; un árbitro sin título completo puede registrarse, postularse y ser asignado; cada insignia nombra el elemento verificado.

### D3 — Roles
- **Regla:** árbitro y organizador como roles principales, con administración interna. Permisos separados; cambiar de rol no puede usarse para eludir restricciones.
- **Implicación:** roles guardados por usuario y evaluados **por acción**; la autorización vive en RLS y en las funciones server-side, no en la interfaz; no existe "rol activo" intercambiable que amplíe permisos sin pasar por el flujo correspondiente; la administración interna usa rol propio y credencial separada de la de 1.x (`ADMIN_KEY`).
- **CA:** tests cruzados: un organizador no ejecuta acciones de árbitro ni de admin, y viceversa; ningún cambio de rol otorga permisos que antes no tenía; el panel de 1.x sigue protegido por `ADMIN_KEY`.

### D4 — Partidos
- **Regla:** partidos independientes y partidos vinculados a torneos.
- **Implicación:** `partido.torneo_id` anulable + `tipo_partido`; validaciones condicionales (campos de torneo solo si está vinculado); listados y filtros por ambos tipos.
- **CA:** se puede crear, listar y editar un partido de cada tipo; un partido vinculado muestra su torneo y uno independiente no exige datos de torneo.

### D5 — Asignaciones
- **Regla:** flujo **publicar → postularse → elegir → confirmar → completar → calificar**. La selección del organizador **no** es asignación confirmada: el árbitro confirma expresamente.
- **Implicación:** máquina de estados con `seleccionado_por/at` y `confirmado_por/at` separados; RLS impide que el organizador escriba `confirmado`; notificación/estado pendiente de confirmación explícito; transiciones acotadas (sin saltos) y registradas.
- **CA:** ningún partido queda "confirmado" sin acción del árbitro; el organizador ve "pendiente de confirmación" hasta que el árbitro confirma; intentos de salto de estado rechazados; al completar queda registro de partido realizado.

### D6 — Incidencias
- **Regla:** distinguir cancelación anticipada, cancelación de último momento, inasistencia, llegada tarde y cancelación del organizador. Registrar quién reportó. Permitir revisión en controversia. Sin sanciones automáticas.
- **Implicación:** tabla de incidencias con `tipo` (los 5), `reportado_por`, `reportado_en`, `estado` (`pendiente` | `en_revision` | `resuelta`), `revisado_por`, `resuelto_en`, `resolucion`, `evidencia`; ningún trigger escriba reputación/sanción automáticamente; solo un rol con permiso puede pasar a `resuelta`.
- **CA:** cada tipo es distinguible en datos y UI; toda incidencia tiene autor; una incidencia en controversia puede quedarse en revisión sin efecto en reputación; no hay código que aplique sanción sin revisión humana.

### D7 — Reputación
- **Regla:** separar indicadores objetivos de desempeño de las calificaciones subjetivas. Las estadísticas se derivan de registros válidos y no son editables manualmente. Mostrar la cantidad de evaluaciones junto al promedio.
- **Implicación:** `estadisticas_*` calculadas (vista o proceso) a partir de partidos completados/incidencias válidas, sin endpoint de escritura; `calificaciones` como hechos subjetivos con `autor`, `partido`, `puntaje`; API pública devuelve `promedio` + `cantidad_evaluaciones` + desglose; no hay columna editable de "puntaje global" escrita por el árbitro.
- **CA:** ninguna ruta de escritura modifica estadísticas; cambiar un partido/incidencia recalcula; toda visualización de promedio incluye el conteo; UI separa objetivos y subjetivos.

### D8 — Privacidad
- **Regla:** no exponer DNI, fecha de nacimiento, WhatsApp ni email en perfiles públicos. Compartir contacto solo cuando corresponde a una asignación, según permisos.
- **Implicación:** esos campos solo en tablas privadas con RLS; vistas/perfiles públicos con lista blanca de campos (nunca "SELECT *"); endpoint de contacto de contraparte solo con asignación en estado válido y para los roles involucrados; sin logs que impriman esos campos.
- **CA:** pruebas negativas con `anon` y con sesión no autorizada: DNI, fecha de nacimiento, WhatsApp y email jamás aparecen; el contacto solo se obtiene con una asignación válida; sin asignación → 403/404.

### D9 — SOS
- **Regla:** conservar la asistencia manual de FechaLista en paralelo al marketplace; registrar si la cobertura vino del marketplace o de una gestión asistida.
- **Implicación:** campo `origen_cobertura` (`marketplace` | `gestion_fecha_lista`) en el registro de cobertura; el flujo manual actual de 1.x sigue funcionando sin cambios; 2.0 no bloquea la vía asistida.
- **CA:** ambas vías registran origen; un partido cubierto manualmente queda identificado como tal; 1.x sigue operativo.

### D10 — Migración
- **Regla:** preservar los identificadores `FL-xxx`. Importar primero en entorno de prueba, detectar duplicados e incompletos, validar fotos, mantener intacta la fuente original. Importar un perfil no crea una cuenta activa; la activación es segura e individual.
- **Implicación:** `fl_id` como clave única y de trazabilidad; `import_batch_id` por corrida; reporte de duplicados/incompletos antes de aceptar; validación de fotos (formato, tamaño, URL accesible); import solo lectura sobre la fuente; perfil importado queda `estado_cuenta = pendiente_de_activacion`; activación con verificación individual (email/consentimiento), nunca masiva.
- **CA:** correr la import en entorno de prueba no modifica la fuente; los `FL-xxx` se conservan sin cambios; el reporte lista duplicados e incompletos; importar N perfiles deja N cuentas inactivas; ninguna cuenta queda activa por el solo hecho de importar.

### D11 — Pagos
- **Regla:** sin pagos integrados en el MVP. Registrar el honorario acordado; si hay estado de pago, distinguir lo declarado de lo efectivamente verificado.
- **Implicación:** `honorario_acordado` (moneda + monto, sin PSP); `estado_pago` opcional con `pago_declarado` y `pago_verificado` + `verificado_por`/`verificado_en`; sin pasarela, sin webhooks, sin montos en la cliente.
- **CA:** se puede registrar el honorario; si se muestra estado, declara­do y verificado son campos distintos y visibles como tales; no existe integración de cobro.

### D12 — Alcance (MVP)
- **Regla:** priorizar el ciclo completo: publicación, postulación, selección, confirmación, partido realizado e historial. Dejar para después chat interno, pagos integrados, matching automático avanzado, aplicaciones móviles nativas y automatizaciones complejas.
- **Implicación:** el roadmap de §5 cierra ese ciclo antes de cualquier feature diferida; las diferidas no se modelan "por si acaso" en las primeras fases (se evitan diseños especulativos).
- **CA:** existe un camino completo punta a punta en 2.0; ninguna funcionalidad diferida está implementada a medias.

---

## 3. Criterios de aceptación globales de 2.0

1. Rutas y funciones de 1.0/1.5 responden igual que la línea base (§6) tras cada fase.
2. 2.0 lee y escribe **solo** en Supabase: cero dependencia de Google Sheets, Drive o Apps Script en el código de 2.0 (el código de 1.x sigue usándolos sin cambios).
3. `FL-xxx` preservados en toda importación.
4. La importación corre primero en entorno de prueba, genera reporte de duplicados/incompletos, valida fotos y no altera la fuente original.
5. Importar no activa cuentas; la activación es individual y verificada.
6. Ningún dato sensible (DNI, fecha de nacimiento, WhatsApp, email) en respuestas públicas.
7. El flujo publicar → postular → elegir → confirmar → completar → calificar se respeta sin saltos; "elegir" nunca equivale a "confirmado".
8. Toda incidencia registra autor y requiere revisión cuando hay controversia; ninguna sanción automática.
9. Estadísticas derivadas, no editables; promedios siempre acompañados de `cantidad_evaluaciones`.
10. Las insignias de verificación corresponden a registros reales de verificación.
11. El SOS manual sigue disponible y toda cobertura registra su origen.
12. Sin pagos integrados; honorario y estado declarado/verificado como campos distintos.
13. El sitio 1.x sigue siendo `output: "static"`: no se cambia `output` ni se agrega adapter a la app existente.
14. Sin secretos ni datos personales en el repositorio ni en el historial de commits.

---

## 4. Arquitectura y separación de versiones

### 4.1 Restricciones

- Astro 5 y Supabase (auth + PostgreSQL + RLS + almacenamiento) a evaluar/adoptar.
- 1.0 y 1.5 siguen operativas, con datos y lógica aislados.
- 2.0 no usa Google Sheets / Drive / Apps Script como fuente operativa.
- Adoptar `/app` **solo** si se demuestra que la configuración resultante no altera páginas ni funciones actuales.

### 4.2 Hechos relevantes (verificados, §1.3)

- La app es **estática** y no tiene `base`: en Astro, crear `src/pages/app/**` genera `dist/app/**` **sin tocar `astro.config.mjs`**.
- No hay redirects ni headers catch-all en `netlify.toml` ni en `public/_redirects`: ninguna regla vigente intercepta `/app/*`.
- El build no depende de red ni de datos → una rama con 2.0 no puede romper el build por datos, solo por errores propios de código.
- No hay tests ni CI: hoy la única red de seguridad es `npm run build`.

### 4.3 Opción A — 2.0 bajo `/app` en el mismo despliegue

**Requisitos para que sea segura (condiciones de adopción):**

1. **Aditividad absoluta.** Solo se agregan reglas con prefijo `/app…` en `netlify.toml`; jamás se modifican ni eliminan `/api/*`, `/admin/arbitros/*`, `/propuesta/*` ni los headers existentes.
2. **`astro.config.mjs` queda intacto** (sin `base`, sin cambios de `output`).
3. **2.0 no usa `/api/*`.** Ese prefijo está reescrito a las funciones de 1.x. Los endpoints de 2.0 van en `/app/...` (páginas) y, si hacen falta funciones, en archivos nuevos bajo `netlify/functions/` invocables por `/.netlify/functions/<nuevo>` o por un rewrite **nuevo** `/app/api/*`.
4. **Sin SPA catch-all global.** Preferir MPA (páginas reales en `src/pages/app/...`). Si algún día se necesita fallback, debe ser `/app/*` acotado y verificando que no tape assets.
5. **Gate de build en cada fase:** `npm ci && npm run build && npm run check` en deploy de preview antes de merge a `main`.
6. **Env aditiva y por contexto.** Nunca renombrar/borrar vars de 1.x; nuevas vars con prefijo `PUBLIC_` definidas por contexto de Netlify.
7. **Espacio de nombres propio en storage** (`sessionStorage`/`localStorage` con prefijo `fechalista.app.` o usar las `sb-*` de Supabase), por convención.

**Riesgos de A:**

| Riesgo | Impacto | Cómo se mitiga |
|---|---|---|
| Un error de compilación de 2.0 bloquea el deploy de 1.x (mismo pipeline) | Alto | Gate de preview + `npm run build`; nunca merge con build roto |
| Edición incorrecta de `netlify.toml` rompe el routing de 1.x | Alto | Solo aditividad; diff revisado; checklist §6 en preview antes y después |
| Agregar dependencias 2.0 rompe el árbol común | Medio | Se agregan en fase propia, con `npm ci` + build verificado |
| Colisión de prefijos de ruta | Medio | Prefijos reservados: `/api`, `/admin`, `/propuesta` pertenecen a 1.x |
| Futura necesidad de SSR en 2.0 (`output: "server"`) | Alto | Prohibido en este esquema. Si aparece, es señal de migrar a B |
| Rollback atado: desactivar 2.0 puede requerir redeploy | Medio | Mantener `/app` bajo flag/commits reversibles |

### 4.4 Opción B — Despliegue independiente

- **Ventajas:** cero riesgo de regresión para 1.x, pipelines y rollback separados, entorno Supabase aislado sin tentación de mezclar.
- **Desventajas:** segundo sitio/dominio o subdominio (`app.fechalista.com.ar`), duplicar configuración de build, SSL/dns, y que `/app` en el dominio principal (preferencia del producto) quede fuera.

### 4.5 Recomendación

**Recomendada: Opción A (`/app` en el mismo despliegue), sujeta a verificación en preview.**

Fundamento: la configuración actual es estática, sin `base` ni adapter, y **no requiere cambios en `astro.config.mjs`** para alojar `/app`; los redirects vigentes son todos prefijo-específicos y no interceptan `/app/*`. El costo real de A es de proceso (gate de build y disciplina de aditividad), no estructural.

**Condición de adopción (go/no-go):** antes de dar por buena A, ejecutar el experimento de Fase 1 — placeholder en `src/pages/app/index.astro`, deploy de preview, y checklist §6 completo comparado contra la línea base. Si **un solo** ítem de 1.x cambia de respuesta, se cae a B.

---

## 5. Roadmap por fases

Cada fase: alcance → fuera de alcance → pruebas → **gate** (condición explícita para avanzar). Una fase por vez.

### F0 — Respaldo y línea base
- **Alcance:** commit de referencia aprobado (§8); `npm ci && npm run build && npm run check` y registro del estado base; checklist §6 corrida base; decisión sobre tag de versión.
- **Fuera de alcance:** cualquier cambio de código.
- **Pruebas:** build y check pasan (o se documenta el estado actual tal cual); checklist §6 ejecutado y registrado.
- **Gate:** commit aprobado y ejecutado + línea base documentada.

### F1 — Aislamiento de 2.0 y regresión de 1.0/1.5
- **Alcance:** crear `src/pages/app/index.astro` (placeholder mínimo, sin dependencias); verificar que el build de 1.x no cambia; correr checklist §6 en preview y comparar con F0. **Prioridad: probar el aislamiento bajo `/app` y la regresión de 1.0/1.5.**
- **Fuera de alcance:** dependencias nuevas, cambios en `astro.config.mjs`/`netlify.toml` (salvo, si hace falta, reglas nuevas **solo** con prefijo `/app`), base de datos, auth, lógica de negocio, `/app/api`, **creación de proyecto Supabase y configuración de credenciales o variables de entorno reales (van en F2)**.
- **Pruebas:** checklist §6 verde en preview; `dist/app/index.html` existe y `dist/` de 1.x byte a byte comparable en rutas 1.x (mismo set de archivos).
- **Gate:** checklist 1.x idéntico a la línea base y `/app` servible. Si falla → se descarta A y se plantea B.

### F2 — Supabase: proyecto, entorno, esquema base y RLS
- **Alcance:** crear el proyecto Supabase de prueba; definir `PUBLIC_SUPABASE_URL` y `PUBLIC_SUPABASE_ANON_KEY` en el contexto de preview de Netlify (sin commitear valores); migraciones versionadas en el repo (`supabase/migrations/`), tablas mínimas (usuarios/perfiles/roles), políticas RLS desde el día 1, seed de prueba sin datos personales reales.
- **Fuera de alcance:** UI, flujos completos, migración de legado.
- **Pruebas:** con `anon` y sin sesión: select/insert/update denegados donde corresponde; con sesión de prueba: solo su propio registro; migración aplica y revierte en entorno de prueba.
- **Gate:** RLS verificado con pruebas escritas; cero tablas públicas por descuido.

### F3 — Autenticación y roles
- **Alcance:** registro/login/logout/recuperación de cuenta; roles árbitro / organizador / administración interna; guardas por acción; matriz de permisos v1.
- **Fuera de alcance:** verificación con documentos (D2 completo), torneos, asignaciones.
- **Pruebas:** cruzadas por rol; "cambiar de rol" no amplía permisos; sesión 1.x (`ADMIN_KEY`/`sessionStorage`) intacta.
- **Gate:** matriz de permisos cubierta por tests; regresión §6 verde.

### F4 — Partidos y torneos
- **Alcance:** alta/edición/listado de partidos independientes y vinculados a torneos; honorario acordado (D11); estados básicos.
- **Fuera de alcance:** asignación, incidencias, pagos.
- **Pruebas:** crear/editar/listar cada tipo; validaciones condicionales; honorario persiste sin integración de cobro.
- **Gate:** ambos tipos funcionales y RLS de escritura restringida por rol.

### F5 — Ciclo de asignación (núcleo del MVP)
- **Alcance:** publicar → postularse → elegir → confirmar → completar, con `confirmado` exclusivo del árbitro.
- **Fuera de alcance:** calificación (F6), incidencias (F7), matching automático.
- **Pruebas:** máquina de estados completa; intentos de salto rechazados; "elegido pero no confirmado" visible y no ejecuta efectos de partido confirmado; regresión §6.
- **Gate:** ciclo punta a punta con dos usuarios reales de prueba.

### F6 — Calificaciones y reputación
- **Alcance:** calificación post-partido, estadísticas derivadas, promedio + cantidad de evaluaciones.
- **Fuera de alcance:** incentivos, ranking público avanzado.
- **Pruebas:** sin ruta de escritura de estadísticas; recálculo tras cambio de partido/incidencia; promedio siempre con conteo; UI separa objetivos/subjetivos.
- **Gate:** D7 cumplido con tests.

### F7 — Incidencias y revisión
- **Alcance:** los 5 tipos de D6, reporte con autor, estados de revisión, resolución por rol con permiso.
- **Fuera de alcance:** sanciones automáticas, apelaciones automatizadas.
- **Pruebas:** cada tipo distinguible; autor registrado; controversia queda en revisión sin efecto sobre reputación; verificar que **no** existe efecto automático.
- **Gate:** D6 cumplido.

### F8 — Privacidad y contacto por asignación
- **Alcance:** endurecer vistas públicas (lista blanca de campos), endpoint de contacto condicionado a asignación válida, revisión de logs.
- **Fuera de alcance:** cifrado en reposo, anonimización histórica.
- **Pruebas:** suite de pruebas negativas de D8 con `anon`, con usuario sin relación y con cada rol.
- **Gate:** cero exposición de los 4 campos sensibles en cualquier respuesta pública.

### F9 — Migración de legado (FL-xxx)
- **Alcance:** import en entorno de prueba, `fl_id` preservado, reporte de duplicados/incompletos, validación de fotos, cuentas en estado pendiente de activación.
- **Fuera de alcance:** activación masiva, reescritura de la fuente, import a producción antes del informe.
- **Pruebas:** fuente intacta (hash/copias sin cambios); conteos y reporte; foto inválida rechazada; N importados = 0 activos.
- **Gate:** informe de import aprobado antes de cualquier corrida productiva.

### F10 — Historial previo, verificación gradual y SOS
- **Alcance:** UI de origen (legacy/v2), insignias derivadas de verificaciones reales, campo `origen_cobertura` del SOS.
- **Fuera de alcance:** verificación documental masiva, automatización de revisión.
- **Pruebas:** legado no aparece verificado por defecto; insignia sin registro ⇒ no se muestra; cobertura manual identificada como tal.
- **Gate:** D1, D2 (básico) y D9 cumplidos.

### F11 — Revisión integral y salida
- **Alcance:** checklist §6 completa en producción, auditoría de privacidad, documentación de operación, decisión de exposición de `/app`.
- **Pruebas:** todas las globales de §3.
- **Gate:** aprobación explícita de producto.

**Diferidas (no entran en el MVP, D12):** chat interno, pagos integrados, matching automático avanzado, apps nativas, automatizaciones complejas.

---

## 6. Checklist de regresión de 1.0/1.5

Correr en la línea base (F0) y tras **cada** fase. `B` = base local (`npx netlify dev`, p. ej. `http://localhost:8888`) o URL de preview.

### 6.1 Build
```powershell
npm ci
npm run build
npm run check
```
- `npm run build` termina sin error.
- Existen: `dist/index.html`, `dist/admin/index.html`, `dist/admin/arbitro/index.html`, `dist/propuesta/index.html`, `dist/registro-arbitro/index.html`, `dist/terminos-y-condiciones/index.html`, `dist/politica-de-privacidad/index.html`, `dist/_redirects`.
- `npm run check`: registrar resultado base **antes** de cualquier cambio (no corregir en F0).

### 6.2 Páginas (esperado: 200)
```powershell
curl.exe -s -o NUL -w "%{http_code}`n" "$B/"
curl.exe -s -o NUL -w "%{http_code}`n" "$B/registro-arbitro"
curl.exe -s -o NUL -w "%{http_code}`n" "$B/propuesta"
curl.exe -s -o NUL -w "%{http_code}`n" "$B/terminos-y-condiciones"
curl.exe -s -o NUL -w "%{http_code}`n" "$B/politica-de-privacidad"
```

### 6.3 Rewrites (esperado: 200 y **mismo HTML** que su destino)
```powershell
# /propuesta/* -> /propuesta
curl.exe -s "$B/propuesta/ABCD1234" -o "$env:TEMP\a.html"; curl.exe -s "$B/propuesta" -o "$env:TEMP\b.html"; fc.exe "$env:TEMP\a.html" "$env:TEMP\b.html"
# /admin/arbitros/* -> /admin/arbitro
curl.exe -s "$B/admin/arbitros/FL-001" -o "$env:TEMP\c.html"; curl.exe -s "$B/admin/arbitro" -o "$env:TEMP\d.html"; fc.exe "$env:TEMP\c.html" "$env:TEMP\d.html"
```
Nota: `/admin/arbitros/*` está **solo** en `netlify.toml`, no en `public/_redirects` (§10).

### 6.4 Headers (esperado: los de `netlify.toml`)
```powershell
curl.exe -s -D - -o NUL "$B/admin"            # X-Robots-Tag: noindex, nofollow | Cache-Control: no-store | X-Frame-Options: DENY | Referrer-Policy: no-referrer
curl.exe -s -D - -o NUL "$B/admin/arbitros/FL-001"   # mismos headers de /admin/*
curl.exe -s -D - -o NUL "$B/propuesta"        # X-Robots-Tag: noindex, nofollow, noarchive | Cache-Control: no-store | X-Frame-Options: DENY | Referrer-Policy: no-referrer
curl.exe -s -D - -o NUL "$B/api/admin-arbitros" # Cache-Control: no-store | X-Robots-Tag: noindex, nofollow
```

### 6.5 Funciones (esperado indicado)
| Prueba | Esperado |
|---|---|
| `POST /api/propuesta` | 405 |
| `GET /api/propuesta` (sin token) | 400 |
| `GET /api/propuesta?token=ab` (formato inválido, <6) | 404 |
| `GET /api/propuesta?token=ABCD1234` (formato válido, inexistente) | 404 (requiere GAS) |
| `GET /api/admin-arbitros` sin clave | 503 si falta `ADMIN_KEY`, 401 si no coincide |
| `GET /api/admin-arbitros?clave=<correcta>` | 200 con `ok:true`, `total`, `estados`, `arbitros` (requiere GAS) |
| `POST /api/admin-propuestas` sin clave | 503/401 |
| `GET /api/admin-propuestas` | 405 (es POST) |
| `POST /api/registro` con JSON inválido | 400 |
| `POST /api/registro` con `honeypot` lleno | 200 `{ok:false}` (no escribe) |
| `GET /.netlify/functions/admin-arbitros?clave=...` | igual que `/api/admin-arbitros` (entrada directa) |

**Cuidado:** `POST /api/registro` y `POST /api/admin-propuestas` **escriben** en Google Sheets. En la línea base, correrlos solo con `APPS_SCRIPT_URL`/`APPS_SCRIPT_TOKEN` de entorno de prueba o saltearlos; no ejecutarlos contra producción.

### 6.6 Aislamiento de estado del navegador
- Tras abrir `/app` con sesión Supabase, verificar que `sessionStorage` 1.x conserva `fechalista.admin.clave` y `fechalista.admin.privados` sin cambios.
- Verificar que 2.0 no usa los prefijos de ruta `/api`, `/admin`, `/propuesta`.

### 6.7 Ante cualquier fase
1. Correr §6.1–6.5 en la preview de **después** y comparar con la línea base.
2. Diferencias no explicadas ⇒ se frena la fase.

---

## 7. Variables de entorno

**Reglas:** ningún valor real en el repo; `.env` sigue ignorado por `.gitignore`; en esta revisión **no** se modificó `.env` ni `.env.example` (`.env.example` es de 1.x y está fuera de alcance hasta aprobación).

### 7.1 Existentes de 1.x — intactas
| Variable | Uso | Dónde |
|---|---|---|
| `APPS_SCRIPT_URL` | endpoint de Apps Script (lectura/escritura de hojas) | funciones Netlify |
| `APPS_SCRIPT_TOKEN` | token de Apps Script | funciones Netlify |
| `ADMIN_KEY` | clave del panel `/admin` | funciones Netlify |
| `FECHA_LISTA_WHATSAPP` | WhatsApp en formato internacional | funciones Netlify |
| `APPS_SCRIPT_TIMEOUT_MS`, `APPS_SCRIPT_PRESUPUESTO_MS` | opcional, timeouts | funciones Netlify |
| `URL`, `DEPLOY_PRIME_URL`, `CONTEXT` | provistas por Netlify | funciones Netlify |

No renombrar, no borrar, no vaciar.

### 7.2 Nuevas para 2.0 (definir en Netlify por contexto; sin valores aquí)
| Variable | Alcance | Notas |
|---|---|---|
| `PUBLIC_SUPABASE_URL` | pública (embebida en build) | URL del proyecto Supabase. Prefijo `PUBLIC_` obligatorio para que Astro la exponga al cliente. |
| `PUBLIC_SUPABASE_ANON_KEY` | pública | Key anónima/publishable; la seguridad la da RLS, no el ocultamiento. |
| `SUPABASE_SERVICE_ROLE_KEY` | **secreta, server-side** | Solo si aparece una función Netlify propia que la necesite. Exigir justificación escrita por uso; jamás en `src/`. |
| `SUPABASE_JWT_SECRET` | secreta, server-side | Solo si se validan JWT en funciones propias. |

- Definir **por contexto**: `branch-deploy`/preview apunta a un proyecto Supabase de prueba; `production` al definitivo.
- **Cuándo:** la configuración de Supabase (proyecto y credenciales) se hace recién en **F2**, no en F1 (decisión de producto 18/10/2026). En F1 no existe ningún proyecto ni credencial de Supabase.
- **No editar `.env.example` en esta fase** (es un archivo existente de 1.x). Documentar el listado de 2.0 aquí; proponer después un ejemplo aparte si se aprueba.

---

## 8. Reglas Git y commit de referencia

1. Prohibido: `git add -A`, `git add .`, commits sin mostrar contenido, `git restore`, `git reset` (cualquier modo destructivo), `git push` sin aprobación, borrados.
2. Todo commit se propone con **lista exacta de rutas + diff resumido** y se ejecuta solo tras aprobación explícita.
3. Nunca: `.env*` con valores, claves, credenciales, datos personales, dumps, fotos de usuarios, `node_modules/`, `dist/`, `.netlify/`, `.astro/`.
4. Un commit = una intención. El respaldo de 2.0 y el refresh del lockfile pueden ir separados.

**Propuesta de commit de referencia (no ejecutada):**

| Opción | Commit | Rutas | Motivo |
|---|---|---|---|
| **Recomendada** | `docs: actualizar estado del repositorio y referencia v1.5` | `docs/FECHALISTA-2.0-PLAN-TECNICO.md` | Único cambio pendiente en `main`; respaldo del plan antes de tocar código |
| No aplica en `main` | `chore: refrescar flags de package-lock (sin cambios de dependencias)` | `package-lock.json` | El lockfile de `main` está limpio; el refresh ya está en `5e0868a` (`arbitra`) |

**Excluidos:** todo lo untracked/ignorado (`node_modules/`), `.env*`, y cualquier archivo ajeno a la lista.

---

## 9. Decisiones pendientes

| # | Pendiente | ¿Bloquea F1? | Propuesta mientras tanto |
|---|---|---|---|
| P1 | ~~¿El HEAD actual (`dd56333`) es la versión 1.5? ¿Crear tag `v1.5`?~~ | — **Resuelto 04/11/2026:** `v1.5` = `dd56333` (tag anotado creado, sin push); `d79fdbe` y `7008b2a` son posteriores de 1.x | — |
| P2 | Definir qué cuenta como "evidencia suficiente" para marcar un dato legado como verificado | No | Default estricto: nada legado verificado sin registro explícito |
| P3 | Formato exacto de las insignias de verificación | No | Indicar siempre "qué se verificó" y "cuándo" |
| P4 | Fórmula de los indicadores objetivos de reputación | No | Definir en F6 con criterio de "registros válidos" |
| P5 | ¿Un mismo usuario puede ser árbitro **y** organizador? | No | Permitir ambos roles con permisos por acción; sin "rol activo" conmutable |
| P6 | Quién revisa incidencias (admin interno vs. organizador) | No | Admin interno como revisor inicial |
| P7 | ~~¿Crear proyecto Supabase en F1 o en F2?~~ | — **Resuelto 18/10/2026:** F1 no toca Supabase; proyecto y credenciales van en F2 | F1 queda limitado a placeholder `/app` + regresión |
| P8 | Proveedor de auth (email+password vs. magic link) y límites de email de Supabase | No | Decidir en F3 |
| P9 | Estrategia de fotos en 2.0 (almacenamiento Supabase vs. Drive de 1.x) | No | Decidir en F9/F4; no replicar Drive por defecto |

---

## 10. Riesgos abiertos (requieren aprobación o verificación)

1. **Discrepancia `public/_redirects` vs `netlify.toml`:** `_redirects` no tiene la regla `/admin/arbitros/*`. Hoy funciona en producción desde `netlify.toml`; no se modificó nada, pero conviene unificar más adelante (requiere aprobación) o al menos verificar el comportamiento en preview.
2. **Mismo pipeline:** cualquier error de 2.0 bloquea el deploy de 1.x (mitigado por el gate de preview; si el gate resulta insuficiente, reevaluar opción B).
3. **Necesidad futura de SSR en 2.0** (`output: "server"`) rompería el supuesto de A: es el disparador para migrar a despliegue independiente.
4. **Supabase como servicio externo:** disponibilidad, límites del plan gratuito y política de emails de auth.
5. **Migración de fotos desde Drive:** disponibilidad/permisos de los archivos; puede dejar URLs rotas → se valida en F9.
6. **Privacidad de contacto 1.x:** `src/config.ts` contiene WhatsApp y email públicos de FechaLista (ya publicados); si algún día dejan de ser públicos, es un cambio de 1.x, fuera del alcance actual.
7. **Sin tests ni CI:** hasta que exista al menos `npm run build` + checklist §6 automatizado, toda fase depende de esa corrida manual.
