# F1 — Línea base de regresión (FechaLista 1.0/1.5)

> Documento de trabajo de F1. Registra el estado reproducible del build y del sitio 1.x **antes** de agregar `/app`.
> No describe código de 2.0: a esta altura `src/pages/app/` no existe.
>
> **Nota de lectura (cierre):** las secciones 1–10 conservan el contenido original del Paso 0 y describen el estado **antes** de `/app`. El cierre de F1, con el Deploy Preview y los criterios de aceptación, se agrega al final en la sección 11.

---

## 1. Datos de la corrida

| Dato | Valor |
|---|---|
| Fecha | 2026-11-04 01:00 (-03:00) |
| Rama | `feat/fechalista-2.0-isolation` |
| Commit de partida | `b62fd21161142461e52f45ad53abbd8fe57b9d20` (`b62fd21`) |
| Working tree al iniciar | Limpio |
| Node | `v24.11.1` |
| npm | `11.6.2` |
| Astro | `5.18.2` (reportado por `astro build` / `astro preview`) |
| Build | `npm run build` → exit code `0` |
| Check | `npm run check` → exit code `0` |
| Snapshot de `dist/` | `%TEMP%\fechalista-f1-baseline\` |
| Manifest de hashes | `%TEMP%\fechalista-f1-baseline\manifest-sha256.csv` |

No se ejecutó `npm ci` ni se instalaron dependencias. Se usó el `node_modules/` existente.

---

## 2. Comandos ejecutados

```powershell
git branch --show-current
git rev-parse HEAD
git status --porcelain=v1
git log -1 --oneline

npm run build
npm run check

# Copia del build a %TEMP%
$base = Join-Path $env:TEMP 'fechalista-f1-baseline'
New-Item -ItemType Directory -Path $base | Out-Null
Copy-Item -Path dist\* -Destination $base -Recurse -Force

# Manifest SHA-256
Get-ChildItem -Path $base -Recurse -File |
  Where-Object { $_.Name -ne 'manifest-sha256.csv' } |
  Sort-Object FullName |
  ForEach-Object {
    $rel = $_.FullName.Substring($base.Length + 1).Replace('\','/')
    [PSCustomObject]@{
      Ruta   = $rel
      Bytes  = $_.Length
      SHA256 = (Get-FileHash $_.FullName -Algorithm SHA256).Hash
    }
  } |
  Export-Csv -Path (Join-Path $base 'manifest-sha256.csv') -NoTypeInformation -Encoding UTF8
```

Verificación local de páginas:

```powershell
npm run preview -- --port 4399
# GET /, /admin, /admin/arbitro, /propuesta, /registro-arbitro,
#     /terminos-y-condiciones, /politica-de-privacidad
```

---

## 3. Resultado de `npm run build`

Salida exacta (sin códigos ANSI):

```text
> fechalista@1.0.0 build
> astro build

00:59:47 [content] Syncing content
00:59:47 [content] Synced content
00:59:47 [types] Generated 239ms
00:59:47 [build] output: "static"
00:59:47 [build] mode: "static"
00:59:47 [build] directory: C:\Users\rodri\OneDrive\Escritorio\fechalista\dist\
00:59:47 [build] Collecting build info...
00:59:47 [build] ✓ Completed in 392ms.
00:59:47 [build] Building static entrypoints...
00:59:52 [vite] ✓ built in 5.29s
00:59:52 [build] ✓ Completed in 5.38s.

 building client (vite)
00:59:52 [vite] transforming...
00:59:52 [vite] ✓ 11 modules transformed.
00:59:52 [vite] rendering chunks...
00:59:53 [vite] computing gzip size...
00:59:53 dist/_astro/arbitro.astro_astro_type_script_index_0_lang.Cj3Ly-js.js           4.75 kB │ gzip: 1.96 kB
00:59:53 dist/_astro/propuesta.astro_astro_type_script_index_0_lang.CknoTmhZ.js         5.18 kB │ gzip: 1.91 kB
00:59:53 dist/_astro/tarjeta.Dbkd5XjW.js                                               11.63 kB │ gzip: 4.07 kB
00:59:53 dist/_astro/registro-arbitro.astro_astro_type_script_index_0_lang.Kz9NIRBC.js 17.36 kB │ gzip: 5.26 kB
00:59:53 dist/_astro/admin.astro_astro_type_script_index_0_lang.Dbgchek_.js            17.69 kB │ gzip: 5.57 kB
00:59:53 [vite] ✓ built in 481ms

 generating static routes
00:59:53 ▶ src/pages/admin/arbitro.astro
00:59:53   └─ /admin/arbitro/index.html (+25ms)
00:59:53 ▶ src/pages/admin.astro
00:59:53   └─ /admin/index.html (+8ms)
00:59:53 ▶ src/pages/index.astro
00:59:53   └─ /index.html (+17ms)
00:59:53 ▶ src/pages/politica-de-privacidad.astro
00:59:53   └─ /politica-de-privacidad/index.html (+7ms)
00:59:53 ▶ src/pages/propuesta.astro
00:59:53   └─ /propuesta/index.html (+6ms)
00:59:53 ▶ src/pages/registro-arbitro.astro
00:59:53   └─ /registro-arbitro/index.html (+8ms)
00:59:53 ▶ src/pages/terminos-y-condiciones.astro
00:59:53   └─ /terminos-y-condiciones/index.html (+6ms)
00:59:53 ✓ Completed in 179ms.

00:59:53 [build] 7 page(s) built in 6.60s
00:59:53 [build] Complete!
EXIT_CODE=0
```

---

## 4. Resultado de `npm run check`

Salida exacta (sin códigos ANSI):

```text
> fechalista@1.0.0 check
> astro check

01:00:07 [content] Syncing content
01:00:07 [content] Synced content
01:00:07 [types] Generated 199ms
01:00:07 [check] Getting diagnostics for Astro files in C:\Users\rodri\OneDrive\Escritorio\fechalista...
src/pages/registro-arbitro.astro:2050:48 - warning ts(6385): 'charCode' is deprecated.

2050         if (pattern.test(String.fromCharCode(e.charCode))) return;

Result (39 files):
- 0 errors
- 0 warnings
- 1 hint

EXIT_CODE=0
```

### Nota sobre el diagnóstico

- El texto del diagnóstico dice `warning ts(6385)`, pero el resumen de `astro check` informa `0 warnings` y `1 hint`.
- El hint es **preexistente** y está fuera del alcance de F1.
- No se corrigió.

---

## 5. Verificación local de páginas

Se levantó `astro preview` sobre el `dist/` recién generado y se pidieron las 7 rutas. Todas respondieron `200`:

| Ruta | Status | Bytes |
|---|---:|---:|
| `/` | 200 | 34448 |
| `/admin` | 200 | 15402 |
| `/admin/arbitro` | 200 | 4742 |
| `/propuesta` | 200 | 3484 |
| `/registro-arbitro` | 200 | 39372 |
| `/terminos-y-condiciones` | 200 | 5101 |
| `/politica-de-privacidad` | 200 | 4697 |

Estos bytes coinciden con los tamaños de los HTML del snapshot.

`astro preview` **no** aplica redirects, rewrites, headers ni funciones de Netlify. Por eso no se probaron localmente:

- `/propuesta/*` → `/propuesta`
- `/admin/arbitros/*` → `/admin/arbitro`
- headers de `netlify.toml`
- funciones de `netlify/functions/`

Esas pruebas requieren `netlify dev` o un Deploy Preview y quedan para la etapa de Preview, después de completar las pruebas locales del Paso 1.

---

## 6. Contenido de `dist/_redirects`

```text
/api/*  /.netlify/functions/:splat  200
/propuesta/*  /propuesta  200
```

Confirmado: **no** incluye `/admin/arbitros/*`. Esa regla vive solo en `netlify.toml`. No se modificó ninguno de los dos archivos.

---

## 7. Inventario del build

Total: **44 archivos** (sin contar `manifest-sha256.csv`).

| Categoría | Cantidad |
|---|---:|
| HTML de rutas | 7 |
| Assets `_astro` (JS + CSS) | 12 |
| Imágenes en `images/` | 23 |
| `_redirects` | 1 |
| `favicon.svg` | 1 |

Todos los archivos actuales pertenecen a **1.0/1.5**. A la fecha de esta línea base no existe ningún archivo de 2.0.

### Archivos de 1.x que deben permanecer idénticos después de agregar `/app`

- Los 7 HTML:
  - `index.html`
  - `admin/index.html`
  - `admin/arbitro/index.html`
  - `propuesta/index.html`
  - `registro-arbitro/index.html`
  - `terminos-y-condiciones/index.html`
  - `politica-de-privacidad/index.html`
- Los 12 assets de `_astro/` (JS y CSS).
- Las 23 imágenes de `images/`.
- `favicon.svg`.
- `_redirects`.

Después del Paso 1 se espera **un solo archivo nuevo**: `app/index.html`. Cualquier otro alta, baja o cambio de hash en 1.x es una señal de regresión y frena la fase.

### Manifest completo

| Ruta | Bytes | SHA-256 |
|---|---:|---|
| `_astro/admin.astro_astro_type_script_index_0_lang.Dbgchek_.js` | 17694 | `98C203B12AC8D138E26D7E0A7FCFA9C3568DF04D6F8DFD61FC93F44D53935A7D` |
| `_astro/admin.Buw9oYoh.css` | 23080 | `9A8365A817B168F2B913C243428242485048975F1C741720404C8DB8A67D1D54` |
| `_astro/arbitro.astro_astro_type_script_index_0_lang.Cj3Ly-js.js` | 4745 | `A9AEDD2786FA84D86A6F224C97C0C223EDE7CD8016B11C14D98E38181C6FC8B0` |
| `_astro/arbitro.BY2-lvlA.css` | 7908 | `295FDECED42CDAA9A5D9EA18A74D7D78340B462EBC12AF7354CF47EE2F236300` |
| `_astro/arbitro.DgkhuT7-.css` | 7625 | `6011964752CEA5369A1A853A0E9034D62285ED9DEF0C07EF137ECECDBADF2743` |
| `_astro/index.CyeyQsUA.css` | 19662 | `D98F67C1F14DBF9C7EF26B526B309C75C9B335296A5AB3BB2E36D409436B3F48` |
| `_astro/politica-de-privacidad.CJJHz0Ly.css` | 5781 | `3521D87F0659D1538C43AA6B20205BE28CC3BD27E0CF53EA76D6CB163A0091CF` |
| `_astro/propuesta.astro_astro_type_script_index_0_lang.CknoTmhZ.js` | 5181 | `0A2A5B5EFAC51263586AFF6E460E8BCEAE173D8090C7819449C7871BFBE9DDE6` |
| `_astro/propuesta.jctT4l-F.css` | 5192 | `9F295D432B2B9EC0A3D34E9AE4D5B8762D0435C033F5CEBD15B555F84C8797C3` |
| `_astro/registro-arbitro.astro_astro_type_script_index_0_lang.Kz9NIRBC.js` | 17356 | `FAFE4E533F9FEFFFAA0EBFB5AEF3AA7DA749D9A81B6A265D695CF844D9E263EA` |
| `_astro/registro-arbitro.BzRMKT7y.css` | 14062 | `3AFF9B137434A1D76A1236645B769C9A62CFD6BA2CAE11C1E2FE1362881EC633` |
| `_astro/tarjeta.Dbkd5XjW.js` | 11629 | `09463F148F0A757C69B1519D7D23704BDAA14125C3DE04D631E089A00AB6B998` |
| `_redirects` | 70 | `9A7F78F181308A1390918ED04A3AC815382D936E244BFA2A4CBC0937E7E13B43` |
| `admin/arbitro/index.html` | 4742 | `7844A85023FA6DF666C21E2209929F42A2F936564B95E9B51F081DE9A36001CA` |
| `admin/index.html` | 15402 | `B673C22F7F603316CCB4093989C370FFC3E40EA670AFC0525A5A510C7FE292B0` |
| `favicon.svg` | 358 | `D2996C2C4D91619A015865A7ED4CADA36C135FF518BA2708CD09650C28107CDD` |
| `images/arbitro-futsal.jpg` | 147389 | `71B196C82DC675CC92C73B65A14F13ED2862B70F6E45D0C700A18110C742867F` |
| `images/cancha.jpg` | 100021 | `18CB5852F3A889A885FE3DD9C022C4206DE662708D507CEF910C1497CBFC40B9` |
| `images/FechaListaLogo.png` | 147867 | `66DBB49BA6C290BB99D47AD638D8EBD7907F1DBC7565157DA65262692604CF76` |
| `images/fechalista-logo.png` | 124229 | `53BC6518C12C6248F3AA76F464CBBDBAC44CD7192E63259130C96824D19B92D4` |
| `images/field-night.svg` | 2238 | `110459A7BCD58A401C5BD5062036C912B58E25D328C999522BE0E2655B3DF4B8` |
| `images/hero-referee.svg` | 3057 | `8F336246FEDC41E0AA5720760829D1197E4FFF65C80E6E2F8604515868C35722` |
| `images/referee-portrait.svg` | 1437 | `A1B6DFB459BA5D53851A90A0A5AB59C8DBA373CC63BE5B74EEE1F8110F1B42CC` |
| `images/terna-arbitral.jpg` | 262824 | `C1ECC01862E8DFFDC14CE3E8F8080DC8582D1CD3653A854A9B70FBED69BD3ECE` |
| `images/torneos/9-de-area.png` | 182387 | `D4021DA3F497DC856A331658440EA494A8BFDBB6CBE8FA9A8FA0E49F126480A7` |
| `images/torneos/am-kappa.png` | 93241 | `F9B0F439C25A975319DAE2D140AFE11461F4EAEBE5F8A08C6020E3277ABDDB29` |
| `images/torneos/bonsai-futbol.png` | 82620 | `E872FB3FBBFCD68EE385E173CC857C1D3AD40AB87877BB165615FA622D2F4BD8` |
| `images/torneos/ciao-futsal.png` | 940564 | `E312D6809F1DCEE68B192CA605FBD735E92F6230134C7F826831F366FEEBE9A6` |
| `images/torneos/copa-amistad.png` | 1344301 | `4B7886F99C0115E9298C95F9081418FF8489879B8FB94307DEE90916918C96A8` |
| `images/torneos/copa-de-las-estrellas.png` | 379861 | `E863E9419DD47BC6EBE4EAFFA724BC54E34D4483D6FFFCCD25C2EFBEF0BC0A02` |
| `images/torneos/desafio-olimpia.png` | 599213 | `F1D143CF1B8C702908CDD09B688741D5196E37002953139A241063289A0BFC3F` |
| `images/torneos/exa.png` | 112324 | `048A0DA766B11FA7C6DEFCF28017C7C2FDC0EB67296AF1B664B222D5C313251E` |
| `images/torneos/inter-school.png` | 289525 | `2E36CA76A758C89D91B615680DAA1256FF079517E775EB7497800411E8CC1C28` |
| `images/torneos/la-organizacion.png` | 10472 | `90E25229AD634AEC616CEEA69D97CEA15B0E3511EC9E71DA57365E80BF5CDE2C` |
| `images/torneos/la-tropa.png` | 468638 | `DFC7C45792033D3938668A4E9B9CCB601F476DBB133C781452AA9D614B4D62B7` |
| `images/torneos/liga-castrol.png` | 63286 | `49D741F104C119068053B03A2DE47D8C75DB4D8CDED3C672D0DA5B8992123712` |
| `images/torneos/panta-league.png` | 605250 | `471A827EB1C97951DF8EA971C4E60BFD7F3FA9230EEE691D755A01946D059063` |
| `images/torneos/super-league.png` | 40051 | `8C31B6862F21DB4C8CF20B22B96F45F5D1B7BC364E318542B35CF208F07D838E` |
| `images/torneos/torneo-almafuerte.png` | 1126312 | `0E69C7F5C01C40E9B1CA7FA3A0E0A6A4111F4F4720092533D07708B203AB6E8E` |
| `index.html` | 34448 | `890FD095966BA310BFD2F17DEE42104B33E63BB08B9B5BBF5452C8E790B4EF3C` |
| `politica-de-privacidad/index.html` | 4697 | `AAC5F71614F699A617F39B9816E07FDBB113F0CE5B412F286E88745A768B0512` |
| `propuesta/index.html` | 3484 | `C95A5D3FC2B1BBD4C07C534395A40F1A28233892533CD4844C0B2FE61113B9FC` |
| `registro-arbitro/index.html` | 39372 | `630643EAF25387D24897F042902039C2F3AB47AC3B73442A60B76B225E32D5C5` |
| `terminos-y-condiciones/index.html` | 5101 | `7E7CF9F76B9A525E62E3EDCEBC7E54B988ACD7FE0972634CAC8183C19349DE78` |

---

## 8. Cómo comparar después del Paso 1

```powershell
$base  = Join-Path $env:TEMP 'fechalista-f1-baseline'
$after = Join-Path $env:TEMP 'fechalista-f1-despues'

New-Item -ItemType Directory -Path $after -Force | Out-Null
Copy-Item -Path dist\* -Destination $after -Recurse -Force

$rows = Get-ChildItem -Path $after -Recurse -File |
  Where-Object { $_.Name -ne 'manifest-sha256.csv' } |
  Sort-Object FullName |
  ForEach-Object {
    $rel = $_.FullName.Substring($after.Length + 1).Replace('\','/')
    [PSCustomObject]@{
      Ruta   = $rel
      Bytes  = $_.Length
      SHA256 = (Get-FileHash $_.FullName -Algorithm SHA256).Hash
    }
  }
$rows | Export-Csv (Join-Path $after 'manifest-sha256.csv') -NoTypeInformation -Encoding UTF8

# Comparar ruta + hash contra la línea base
Compare-Object `
  (Import-Csv (Join-Path $base 'manifest-sha256.csv')) `
  (Import-Csv (Join-Path $after 'manifest-sha256.csv')) `
  -Property Ruta, SHA256 |
  Format-Table -AutoSize
```

Interpretación esperada:

- `SideIndicator =>` para `app/index.html` y solo para ese archivo.
- Cero diferencias en los 44 archivos de 1.x.
- Si aparece cualquier otra diferencia, se frena el Paso 1 y se investiga antes de continuar.

---

## 9. Advertencias y limitaciones

1. `dist/` está ignorado por Git (`.gitignore`). El snapshot y el manifest viven en `%TEMP%`, no en el repositorio.
2. La línea base se generó recién después de `npm run build`; el `dist/` previo (29/10) estaba desactualizado y **no** se usó.
3. No se ejecutó `npm ci` ni se instalaron dependencias.
4. No se modificó ningún archivo de la aplicación, configuración, `netlify.toml`, `public/_redirects` ni `astro.config.mjs`.
5. No se creó `src/pages/app/index.astro`.
6. No se llamó a ningún endpoint con payload válido ni se hizo ninguna escritura en Google Sheets.
7. No se probaron redirects, rewrites, headers ni funciones de Netlify: requieren `netlify dev` o Deploy Preview.
8. El hint `ts(6385)` de `registro-arbitro.astro` es preexistente y no se corrigió.
9. La diferencia entre `public/_redirects` y `netlify.toml` (`/admin/arbitros/*`) sigue sin cambios. Es deuda conocida; no se toca en F1.
10. La comparación byte a byte de `dist/` es sensible a cambios de hashes de Vite/Astro. Si el Paso 1 solo agrega una página autónoma, no debería cambiar ningún hash de 1.x. Si cambia, se trata como regresión hasta demostrar lo contrario.

---

## 10. Estado al cierre del Paso 0

- Build: ✅ exit `0`, 7 páginas.
- Check: ✅ exit `0`, 0 errores, 0 warnings, 1 hint preexistente.
- Snapshot: ✅ `%TEMP%\fechalista-f1-baseline\`.
- Manifest: ✅ 44 archivos con SHA-256.
- Páginas locales: ✅ 7/7 responden `200`.
- Cambios de aplicación: ninguno.
- Commit/push/tag/checkout: ninguno.

Siguiente paso autorizado pendiente: **Paso 1 — crear `src/pages/app/index.astro`**. No iniciado.

---

## 11. Cierre de F1 (2026-11-11)

> Sección agregada al cierre de la fase. No reemplaza ni corrige los resultados de las secciones 1–10: esos valores corresponden al Paso 0 y se mantienen como registro histórico.

### 11.1 Alcance entregado

| Elemento | Estado |
|---|---|
| Página `/app` | `src/pages/app/index.astro` (267 líneas) |
| Dependencias nuevas | Ninguna |
| Imports de 1.x (`Base.astro`, componentes, CSS global) | Ninguno |
| JavaScript propio | Ninguno |
| Llamadas de red / formularios / imágenes / recursos externos | Ninguno |
| Metadatos de indexación | `noindex, nofollow, noarchive` + `googlebot: noindex, nofollow` |
| Archivos de 1.x modificados | Ninguno |
| Configuración modificada (`astro.config.mjs`, `netlify.toml`, `public/_redirects`) | Ninguna |
| Documentación | Este archivo (`docs/F1-LINEA-BASE.md`) |

La página es estática y autónoma: CSS embebido, HTML semántico, sin recursos externos.

### 11.2 Validaciones locales cerradas

| Validación | Resultado |
|---|---|
| `npm run build` | Exit `0`. 8 páginas generadas (las 7 de 1.x + `app/index.html`). |
| Comparación SHA-256 contra la línea base | 44/44 archivos originales idénticos. 0 modificados, 0 faltantes, 1 nuevo: `app/index.html`. |
| Tamaño de `app/index.html` | 5556 bytes |
| `npm run check` | Exit `0`. 40 archivos: 0 errores, 0 warnings, 1 hint preexistente. |
| Hint preexistente | `ts(6385)` en `src/pages/registro-arbitro.astro:2050:48` (`charCode` deprecado). Sin diagnósticos nuevos. |
| `/app` en `dist/app/index.html` | Título FechaLista 2.0, mensaje «En construcción», `noindex, nofollow`, 0 `<script>`, 0 referencias `http(s)://`, 0 `/api/`, 0 `_astro/`, 0 `<form>`, 0 `<img>`. |
| Aislamiento de `/app` | Ningún redirect/rewrite de 1.x captura `/app`. Sin dependencias de recursos ni endpoints de 1.x. |
| Configuración sin cambios | `netlify.toml`, `public/_redirects` y `astro.config.mjs` sin diferencias en Git; hashes idénticos a la línea base. |

### 11.3 Deploy Preview

| Dato | Valor |
|---|---|
| URL | `https://6af522a8194e0ddd0d54e0b9--fechalista.netlify.app` |
| Tipo | Deploy Preview (no producción) |
| Rama | `feat/fechalista-2.0-isolation` |
| HEAD de referencia | `b62fd21161142461e52f45ad53abbd8fe57b9d20` |
| Publicado con `--prod` | No |
| `/app` en el deploy | HTTP `200`, 5556 bytes |
| SHA-256 de `/app` publicado | `1FC038FDC06E6BB5BA000B35E3E942F82C8CFBDBA59CD814D5144065064A4900` |
| SHA-256 de `dist/app/index.html` | `1FC038FDC06E6BB5BA000B35E3E942F82C8CFBDBA59CD814D5144065064A4900` |

El HTML publicado de `/app` es **idéntico byte a byte** al generado en el build local (mismo tamaño y mismo SHA-256).

#### Rutas verificadas en el Deploy Preview

Todas respondieron `200`:

| Ruta | Status | Bytes |
|---|---:|---:|
| `/` | 200 | 34448 |
| `/admin` | 200 | 15402 |
| `/admin/arbitro` | 200 | 4742 |
| `/propuesta` | 200 | 3484 |
| `/registro-arbitro` | 200 | 39372 |
| `/terminos-y-condiciones` | 200 | 5101 |
| `/politica-de-privacidad` | 200 | 4697 |
| `/app` | 200 | 5556 |

También se verificaron los rewrites en el Preview:

| Ruta | Status | Destino |
|---|---:|---|
| `/propuesta/ABCD1234` | 200 | Página estática de propuestas (3484 bytes) |
| `/admin/arbitros/FL-001` | 200 | Página estática de perfil de árbitro (4742 bytes) |

Además de esta verificación HTTP, el usuario confirmó visualmente que `/app` y las rutas originales se ven correctamente.

#### Confirmación de no publicación en producción

Consultado el 2026-11-11, solo lectura:

- `https://fechalista.netlify.app/app` → **404**. `/app` no está publicado en producción.
- `https://fechalista.netlify.app/` → `200`, título de FechaLista 1.x.

No se publicó ningún deploy con `--prod`, no se modificó el alias de producción y no se alteró el sitio productivo.

La condición de Deploy Preview se verificó de forma indirecta: la URL corresponde al formato de preview de Netlify y el mismo path en producción responde 404. El comando exacto usado para publicar no puede reconstruirse solo desde el repositorio.

### 11.4 Incidencia conocida: `/propuesta` en Netlify Dev local (Windows)

Durante las pruebas locales, `netlify dev` no sirvió `/propuesta` correctamente:

| Escenario | Resultado |
|---|---|
| `netlify dev` con proxy a Astro dev | `/propuesta` → 404 |
| `netlify dev --dir dist --framework static` | `/propuesta` → 403 (`{"statusCode":403,"error":"Forbidden"}`) |
| `astro dev` directo (`:4321`) | `/propuesta` → 200 |
| Servidor estático interno de Netlify (`:3999`) | `/propuesta` y `/propuesta/index.html` → 200 |
| `netlify dev` static, `/propuesta/ABCD1234` | 200 |
| `netlify dev` static, `/admin/arbitros/FL-001` | 200 |
| Deploy Preview real | `/propuesta` → 200 |

Los logs locales muestran el rewrite con separador Windows:

```text
Rewrote URL to /propuesta\index.html
[404] /propuesta\index
```

Conclusión: la falla se limita al entorno local de Netlify CLI sobre Windows al resolver el rewrite con `\`. **No se reprodujo en el Deploy Preview** y no se considera una regresión de F1. No se corrigió: la corrección quedaría fuera del alcance de esta fase. No se demostró contra una línea base previa sin `/app` porque eso requeriría checkout, prohibido en F1.

Nota: durante esas pruebas el CLI generó un `deno.lock` en la raíz (bootstrap de Edge Functions). No forma parte del alcance de F1, no se versionó y no está presente en el working tree actual.

### 11.5 Criterios de aceptación de F1

| Criterio | Resultado | Evidencia |
|---|:---:|---|
| Existe una ruta `/app` estática y autónoma | ✅ | `src/pages/app/index.astro`; `dist/app/index.html`; Preview 200 |
| `/app` no depende de 1.x | ✅ | 0 imports, 0 `_astro/`, 0 `/api/`, 0 recursos externos |
| `/app` no es indexable | ✅ | `noindex, nofollow, noarchive` + `googlebot` |
| 1.x permanece intacto | ✅ | 44/44 hashes idénticos; 0 modificados; 0 faltantes |
| No se modificó configuración | ✅ | `git diff` vacío para `netlify.toml`, `public/_redirects`, `astro.config.mjs` |
| Build correcto | ✅ | Exit `0`, 8 páginas |
| Check sin diagnósticos nuevos | ✅ | 0 errores, 0 warnings, 1 hint preexistente |
| Único archivo nuevo esperado | ✅ | `app/index.html` (5556 bytes) |
| Rutas de 1.x siguen resolviendo | ✅ | 7/7 en Preview, más rewrites |
| No se publicó en producción | ✅ | `/app` en producción → 404 |
| Incidencia local documentada | ✅ | Sección 11.4; no reproducida en Preview |
| Sin commit/push/tag/checkout | ✅ | Working tree sin stage ni commit |

**Resultado final: F1 aceptada.** El placeholder `/app` queda aislado, validado localmente y verificado en un Deploy Preview, sin impactar 1.0/1.5 ni producción.

### 11.6 Estado final de Git

```text
$ git branch --show-current
feat/fechalista-2.0-isolation

$ git rev-parse HEAD
b62fd21161142461e52f45ad53abbd8fe57b9d20

$ git status --porcelain=v1 --untracked-files=all
?? docs/F1-LINEA-BASE.md
?? src/pages/app/index.astro

$ git diff --name-only
(sin salida)

$ git diff --cached --name-only
(sin salida)
```

- Todo sin stage y sin commit.
- Sin `git add`, `commit`, `push`, `tag`, `checkout`, `merge` ni `reset`.
- `HEAD` se mantiene en `b62fd21161142461e52f45ad53abbd8fe57b9d20`.
- No se publicó otro deploy.

### 11.7 Datos que no pueden verificarse desde el repositorio

1. La confirmación visual humana del Preview proviene del usuario; esta documentación verificó HTTP, contenido y hash, no la percepción visual.
2. El identificador `6af522a8194e0ddd0d54e0b9` es un ID de deploy de Netlify, no un SHA de Git. No se puede mapear a un commit solo con el repositorio; se documenta el HEAD declarado `b62fd21`.
3. La fecha y hora exactas de publicación del Preview no quedaron registradas y requerirían acceso autenticado a Netlify.
4. La atribución de la falla local de `/propuesta` al manejo de rutas de Windows se basa en logs y pruebas de control, no en una comparación contra la rama previa a `/app`.
5. La verificación de que el sitio de producción es `fechalista.netlify.app` se infiere de la URL del Preview; se comprobó que su `/` responde con FechaLista 1.x y que `/app` da 404.
