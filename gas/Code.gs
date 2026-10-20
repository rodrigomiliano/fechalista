const SHEET_NAME_ = "ARBITROS";
const SHEET_PROPUESTAS_ = "PROPUESTAS";
const ID_PREFIX_ = "FL";
const MAX_PHOTO_BYTES_ = 5 * 1024 * 1024;
const ALLOWED_MIMES_ = ["image/jpeg", "image/png", "image/webp"];
const EXT_BY_MIME_ = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
const ACCION_LISTAR_ARBITROS_ = "listar-arbitros";
const ACCION_GUARDAR_PROPUESTA_ = "guardar-propuesta";
const ACCION_LEER_PROPUESTA_ = "leer-propuesta";
const MAX_IDS_CONSULTA_ = 100;

// Código corto que identifica una propuesta guardada en la solapa PROPUESTAS.
const LARGO_CODIGO_ = 10;
const ALFABETO_CODIGO_ = "abcdefghijklmnopqrstuvwxyz0123456789";

// Encabezados (y alias tolerantes a tildes/mayúsculas) de la solapa PROPUESTAS.
const COLUMNAS_PROPUESTA_ = {
  codigo: ["Codigo", "Código", "Code"],
  creada: ["Creada", "Creada el", "Fecha creacion", "Fecha de creacion"],
  fecha: ["Fecha partido", "Fecha del partido"],
  partido: ["Partido", "Partido (JSON)", "Partido JSON", "Datos del partido"],
  arbitros: ["Arbitros", "Árbitros", "Arbitros (IDs)", "IDs"],
  estado: ["Estado"],
};

const LABELS_ = {
  experiencia: { "menos-1": "Menos de 1 año", "1-2": "1 a 2 años", "3-5": "3 a 5 años", "mas-5": "Más de 5 años" },
  certificacion: { si: "Sí", no: "No", formacion: "En formación" },
  partidos_mes: { "1-4": "1 a 4", "5-8": "5 a 8", "9-15": "9 a 15", "mas-15": "Más de 15" },
  modalidades: { futbol5: "Fútbol 5", futbol6: "Fútbol 6", futbol7: "Fútbol 7", futbol8: "Fútbol 8", futbol9: "Fútbol 9", futbol11: "Fútbol 11", otra: "Otra modalidad" },
  categorias: { "amateur-m": "Amateur masculino", "amateur-f": "Amateur femenino", infantil: "Infantil", juvenil: "Juvenil", mayores: "Mayores", potrero: "Potrero", lgbt: "LGBT+ / diversidad", otras: "Otras" },
  zonas: { caba: "CABA", norte: "Zona Norte", oeste: "Zona Oeste", sur: "Zona Sur", laplata: "La Plata", interior: "Interior", otra: "Otra" },
  transporte: { auto: "Auto", moto: "Moto", publico: "Transporte público", otro: "Otro" },
  dias: { lunes: "Lunes", martes: "Martes", miercoles: "Miércoles", jueves: "Jueves", viernes: "Viernes", sabado: "Sábado", domingo: "Domingo" },
  horarios: { manana: "Mañana", tarde: "Tarde", noche: "Noche" },
  urgencia: { "mismo-dia": "Sí, incluso el mismo día", horas: "Sí, con algunas horas de anticipación", "dia-anterior": "Sí, con al menos un día", "no-urgente": "No acepto convocatorias urgentes" },
  anticipacion: { "1h": "1 hora", "3h": "3 horas", "6h": "6 horas", "12h": "12 horas", "24h": "24 horas", "mas-24h": "Más de 24 horas" },
  indumentaria: { si: "Sí", no: "No" },
  elementos: { silbato: "Silbato", amarilla: "Tarjeta amarilla", roja: "Tarjeta roja", azul: "Tarjeta azul", otro: "Otro" },
  adicional: { si: "Sí", no: "No", depende: "Depende del partido" },
  urgentes_fechalista: { "si-whatsapp": "Sí, por WhatsApp", "si-otro": "Sí, por otro medio", no: "No" },
};

const FIELD_MAP_ = [
  ["apellido", "Apellido(s)", "text"],
  ["nombre", "Nombre(s)", "text"],
  ["dni", "DNI", "text"],
  ["nacimiento", "Fecha de nacimiento", "text"],
  ["whatsapp", "WhatsApp", "text"],
  ["email", "Email", "text"],
  ["instagram", "Instagram", "text"],
  ["experiencia", "¿Hace cuánto arbitrás?", "single"],
  ["certificacion", "¿Tenés título o certificación de árbitro?", "single"],
  ["certificacion_cual", "¿Cuál es tu título o certificación?", "text"],
  ["certificacion_formacion", "¿Dónde te formaste?", "text"],
  ["torneos", "¿Con qué torneos, ligas o competencias trabajaste?", "text"],
  ["partidos_mes", "¿Cuántos partidos arbitrás aproximadamente por mes?", "single"],
  ["modalidades", "¿Qué modalidades arbitrás?", "multi"],
  ["categorias", "¿Qué categorías arbitrás?", "multi"],
  ["zonas", "¿En qué zonas podés trabajar?", "zonas"],
  ["transporte", "¿Cómo te movés normalmente?", "multi"],
  ["dias", "¿Qué días solés tener disponibilidad?", "multi"],
  ["horarios", "¿En qué horarios?", "multi"],
  ["urgencia", "¿Aceptás convocatorias con poca anticipación?", "single"],
  ["anticipacion", "Anticipación mínima habitual", "single"],
  ["indumentaria", "¿Contás con indumentaria adecuada para arbitrar?", "single"],
  ["elementos", "¿Qué elementos de arbitraje tenés?", "multi"],
  ["honorarios", "¿Cuánto cobrás habitualmente por partido?", "text"],
  ["adicional", "¿Aceptás un adicional por urgencia?", "single"],
  ["adicional_monto", "¿Qué adicional considerás razonable?", "text"],
  ["urgentes_fechalista", "¿Querés recibir convocatorias urgentes de FechaLista?", "single"],
  ["descripcion", "Contanos brevemente sobre vos como árbitro", "text"],
];

const INTERNAL_MAP_ = [
  ["Partidos FechaLista", 0],
  ["Asistencias", 0],
  ["Cancelaciones", 0],
  ["No asistencias", 0],
  ["Calificación promedio", ""],
  ["Último feedback", ""],
  ["Notas internas", ""],
];

function doGet(e) {
  try {
    const params = (e && e.parameter) || {};
    const accion = String(params.accion || "");

    if (accion !== ACCION_LISTAR_ARBITROS_ && accion !== ACCION_LEER_PROPUESTA_) {
      return respond_({ ok: false, message: "Usá POST." });
    }

    const props = PropertiesService.getScriptProperties();
    const token = params.token;
    if (!token || token !== props.getProperty("APPS_SCRIPT_TOKEN")) {
      return respond_({ ok: false, message: "Acceso denegado" });
    }

    // Una propuesta guardada se resuelve por su código corto: leemos la fila
    // y devolvemos el partido + los árbitros elegidos en una sola llamada.
    if (accion === ACCION_LEER_PROPUESTA_) {
      return leerPropuestaCompleta_(params.codigo);
    }

    // Si llega una lista de IDs, devolvemos solo esas filas (propuestas).
    // Sin IDs devolvemos todo (panel admin), así el cambio es compatible.
    const ids = parseIds_(params.ids);
    const arbitros = ids ? leerArbitrosPorIds_(ids) : leerArbitros_();

    return respond_({ ok: true, headers: leerHeaders_(), arbitros: arbitros });
  } catch (err) {
    console.error("listar-arbitros error: " + (err && err.stack ? err.stack : String(err)));
    return respond_({ ok: false, message: "No pudimos leer los árbitros." });
  }
}

function leerHeaders_() {
  return headersDeHoja_(obtenerHoja_());
}

function headersDeHoja_(sheet) {
  const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn() || 1).getValues()[0];
  return headers.map(function (h) {
    return h == null ? "" : String(h).trim();
  });
}

function normalizarHeader_(valor) {
  return String(valor == null ? "" : valor)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

function indiceColumna_(headers, alias) {
  const objetivos = {};
  for (let i = 0; i < alias.length; i++) objetivos[normalizarHeader_(alias[i])] = true;
  for (let c = 0; c < headers.length; c++) {
    if (objetivos[normalizarHeader_(headers[c])]) return c;
  }
  return -1;
}

function leerArbitros_() {
  const sheet = obtenerHoja_();
  const lastRow = sheet.getLastRow();
  const lastCol = sheet.getLastColumn();
  if (lastRow < 2 || lastCol < 1) return [];

  const headers = leerHeaders_();
  const values = sheet.getRange(2, 1, lastRow - 1, lastCol).getValues();
  const arbitros = [];

  for (var r = 0; r < values.length; r++) {
    var fila = values[r];
    var vacia = true;
    for (var c = 0; c < fila.length; c++) {
      if (celdaATexto_(fila[c]) !== "") {
        vacia = false;
        break;
      }
    }
    if (vacia) continue;

    var arbitro = {};
    for (var i = 0; i < headers.length; i++) {
      var header = headers[i];
      if (!header) continue;
      arbitro[header] = celdaATexto_(fila[i]);
    }
    arbitros.push(arbitro);
  }

  return arbitros;
}

function parseIds_(valor) {
  if (valor == null) return null;
  const lista = Array.isArray(valor) ? valor : String(valor).split(",");
  const vistos = {};
  const ids = [];
  for (let i = 0; i < lista.length && ids.length < MAX_IDS_CONSULTA_; i++) {
    const id = String(lista[i] == null ? "" : lista[i]).trim();
    if (!id) continue;
    const clave = id.toLowerCase();
    if (vistos[clave]) continue;
    vistos[clave] = true;
    ids.push(id);
  }
  return ids.length ? ids : null;
}

function leerArbitrosPorIds_(ids) {
  const sheet = obtenerHoja_();
  const lastRow = sheet.getLastRow();
  const lastCol = sheet.getLastColumn();
  if (lastRow < 2 || lastCol < 1) return [];

  const headers = leerHeaders_();
  const idCol = indiceColumna_(headers, ["ID"]);
  if (idCol < 0) return [];

  const buscados = {};
  for (let k = 0; k < ids.length; k++) buscados[String(ids[k]).toLowerCase()] = true;

  const values = sheet.getRange(2, 1, lastRow - 1, lastCol).getValues();
  const arbitros = [];

  for (let r = 0; r < values.length; r++) {
    const fila = values[r];
    const idActual = celdaATexto_(fila[idCol]).toLowerCase();
    if (!idActual || !buscados[idActual]) continue;

    const arbitro = {};
    for (let i = 0; i < headers.length; i++) {
      const header = headers[i];
      if (!header) continue;
      arbitro[header] = celdaATexto_(fila[i]);
    }
    arbitros.push(arbitro);
  }

  return arbitros;
}

/* ------------------------------------------------------------------ */
/* Propuestas guardadas (solapa PROPUESTAS)                            */
/* ------------------------------------------------------------------ */

function obtenerHojaPropuestas_() {
  const props = PropertiesService.getScriptProperties();
  const sheet = SpreadsheetApp.openById(props.getProperty("SHEET_ID")).getSheetByName(SHEET_PROPUESTAS_);
  if (!sheet) {
    throw new Error("PROPUESTAS_SHEET_NOT_FOUND");
  }
  return sheet;
}

function generarCodigo_() {
  const hex =
    Utilities.getUuid().replace(/-/g, "") + Utilities.getUuid().replace(/-/g, "");
  let codigo = "";
  for (let i = 0; i < LARGO_CODIGO_; i++) {
    const par = parseInt(hex.substr(i * 2, 2), 16);
    codigo += ALFABETO_CODIGO_.charAt(par % ALFABETO_CODIGO_.length);
  }
  return codigo;
}

function leerCodigos_(sheet, colCodigo) {
  const lastRow = sheet.getLastRow();
  const set = {};
  if (lastRow < 2) return set;
  const values = sheet.getRange(2, colCodigo + 1, lastRow - 1, 1).getValues();
  for (let i = 0; i < values.length; i++) {
    const valor = celdaATexto_(values[i][0]).toLowerCase();
    if (valor) set[valor] = true;
  }
  return set;
}

function guardarPropuesta_(partido, ids) {
  const sheet = obtenerHojaPropuestas_();
  const headers = headersDeHoja_(sheet);
  const colCodigo = indiceColumna_(headers, COLUMNAS_PROPUESTA_.codigo);
  const colCreada = indiceColumna_(headers, COLUMNAS_PROPUESTA_.creada);
  const colFecha = indiceColumna_(headers, COLUMNAS_PROPUESTA_.fecha);
  const colPartido = indiceColumna_(headers, COLUMNAS_PROPUESTA_.partido);
  const colArbitros = indiceColumna_(headers, COLUMNAS_PROPUESTA_.arbitros);
  const colEstado = indiceColumna_(headers, COLUMNAS_PROPUESTA_.estado);

  if (colCodigo < 0 || colPartido < 0 || colArbitros < 0) {
    throw new Error("PROPUESTAS_HEADERS");
  }

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) {
    throw new Error("LOCK_TIMEOUT");
  }
  try {
    const existentes = leerCodigos_(sheet, colCodigo);
    let codigo = "";
    for (let intento = 0; intento < 20 && !codigo; intento++) {
      const candidato = generarCodigo_();
      if (!existentes[candidato]) codigo = candidato;
    }
    if (!codigo) throw new Error("CODIGO_COLISION");

    const fila = new Array(headers.length).fill("");
    fila[colCodigo] = codigo;
    if (colCreada >= 0) {
      fila[colCreada] = Utilities.formatDate(
        new Date(),
        Session.getScriptTimeZone(),
        "yyyy-MM-dd HH:mm:ss",
      );
    }
    if (colFecha >= 0) fila[colFecha] = String((partido && partido.fecha) || "");
    fila[colPartido] = JSON.stringify(partido || {});
    fila[colArbitros] = (ids || []).join(", ");
    if (colEstado >= 0) fila[colEstado] = "activa";
    sheet.appendRow(fila);
    return codigo;
  } finally {
    lock.releaseLock();
  }
}

function buscarPropuesta_(codigo) {
  const objetivo = String(codigo == null ? "" : codigo).trim().toLowerCase();
  if (!objetivo) return null;

  const sheet = obtenerHojaPropuestas_();
  const lastRow = sheet.getLastRow();
  const lastCol = sheet.getLastColumn();
  if (lastRow < 2 || lastCol < 1) return null;

  const headers = headersDeHoja_(sheet);
  const colCodigo = indiceColumna_(headers, COLUMNAS_PROPUESTA_.codigo);
  const colPartido = indiceColumna_(headers, COLUMNAS_PROPUESTA_.partido);
  const colArbitros = indiceColumna_(headers, COLUMNAS_PROPUESTA_.arbitros);
  const colEstado = indiceColumna_(headers, COLUMNAS_PROPUESTA_.estado);
  if (colCodigo < 0 || colPartido < 0 || colArbitros < 0) {
    throw new Error("PROPUESTAS_HEADERS");
  }

  const values = sheet.getRange(2, 1, lastRow - 1, lastCol).getValues();
  for (let r = 0; r < values.length; r++) {
    const fila = values[r];
    const actual = celdaATexto_(fila[colCodigo]).toLowerCase();
    if (!actual || actual !== objetivo) continue;

    if (colEstado >= 0) {
      const estado = celdaATexto_(fila[colEstado]).toLowerCase();
      if (estado && estado !== "activa") return null;
    }

    let partido = {};
    try {
      partido = JSON.parse(celdaATexto_(fila[colPartido])) || {};
    } catch (err) {
      partido = {};
    }

    const ids = String(celdaATexto_(fila[colArbitros]))
      .split(",")
      .map(function (x) {
        return x.trim();
      })
      .filter(Boolean);

    return { partido: partido, ids: ids };
  }
  return null;
}

function leerPropuestaCompleta_(codigo) {
  try {
    const propuesta = buscarPropuesta_(codigo);
    if (!propuesta) return respond_({ ok: true, encontrada: false });

    const arbitros = propuesta.ids.length ? leerArbitrosPorIds_(propuesta.ids) : [];
    return respond_({
      ok: true,
      encontrada: true,
      partido: propuesta.partido,
      ids: propuesta.ids,
      arbitros: arbitros,
    });
  } catch (err) {
    console.error("leer-propuesta error: " + (err && err.stack ? err.stack : String(err)));
    return respond_({ ok: false, message: "No pudimos leer la propuesta." });
  }
}

function guardarPropuestaDesdePayload_(payload) {
  const partido = payload && payload.partido;
  const ids = payload && payload.ids;
  if (!partido || typeof partido !== "object" || !Array.isArray(ids)) {
    return respond_({ ok: false, message: "Propuesta inválida." });
  }

  const limpios = [];
  for (let i = 0; i < ids.length && limpios.length < MAX_IDS_CONSULTA_; i++) {
    const id = String(ids[i] == null ? "" : ids[i]).trim();
    if (id) limpios.push(id);
  }
  if (!limpios.length) {
    return respond_({ ok: false, message: "La propuesta no tiene árbitros." });
  }

  try {
    const codigo = guardarPropuesta_(partido, limpios);
    return respond_({ ok: true, codigo: codigo });
  } catch (err) {
    console.error("guardar-propuesta error: " + (err && err.stack ? err.stack : String(err)));
    return respond_({ ok: false, message: "No pudimos guardar la propuesta." });
  }
}

function celdaATexto_(value) {
  if (value == null) return "";
  if (Object.prototype.toString.call(value) === "[object Date]") {
    return Utilities.formatDate(value, Session.getScriptTimeZone(), "yyyy-MM-dd");
  }
  if (typeof value === "number") {
    return isFinite(value) ? String(value) : "";
  }
  return String(value).trim();
}

function obtenerHoja_() {
  const props = PropertiesService.getScriptProperties();
  const sheet = SpreadsheetApp.openById(props.getProperty("SHEET_ID")).getSheetByName(SHEET_NAME_);
  if (!sheet) {
    throw new Error("SHEET_NOT_FOUND");
  }
  return sheet;
}

function doPost(e) {
  try {
    const props = PropertiesService.getScriptProperties();

    const token = e && e.parameter ? e.parameter.token : null;
    if (!token || token !== props.getProperty("APPS_SCRIPT_TOKEN")) {
      return respond_({ ok: false, message: "Acceso denegado" });
    }

    if (!e || !e.postData || !e.postData.contents) {
      return respond_({ ok: false, message: "Solicitud inválida" });
    }

    let payload;
    try {
      payload = JSON.parse(e.postData.contents);
    } catch (err) {
      return respond_({ ok: false, message: "Datos inválidos" });
    }

    // Guardar una propuesta desde el panel /admin.
    if (payload.accion === ACCION_GUARDAR_PROPUESTA_) {
      return guardarPropuestaDesdePayload_(payload);
    }

    if (payload.honeypot && String(payload.honeypot).trim() !== "") {
      console.error("Registro rechazado por honeypot: " + JSON.stringify(payload.honeypot));
      return respond_({ ok: false, message: "Solicitud inválida" });
    }

    const data = (payload && payload.data) || {};
    if (!data.nombre || !data.apellido || !data.dni || !data.email || !data.whatsapp) {
      return respond_({ ok: false, message: "Faltan datos obligatorios" });
    }

    let foto = null;
    if (payload.foto) {
      foto = payload.foto;
      if (!foto.base64 || ALLOWED_MIMES_.indexOf(foto.mime) === -1) {
        return respond_({ ok: false, message: "La foto debe ser JPG, PNG o WEBP." });
      }
      foto.bytes = Utilities.base64Decode(foto.base64);
      if (foto.bytes.length > MAX_PHOTO_BYTES_) {
        return respond_({ ok: false, message: "La foto supera los 5 MB." });
      }
    }

    const sheet = SpreadsheetApp.openById(props.getProperty("SHEET_ID")).getSheetByName(SHEET_NAME_);
    if (!sheet) {
      throw new Error("SHEET_NOT_FOUND");
    }
    const headers = headersDeHoja_(sheet);
    const dniCol = indiceColumna_(headers, ["DNI"]);
    const dniValue = String((data.dni || "") + "").trim();
    if (dniCol >= 0 && dniValue) {
      const lastRow = Math.max(sheet.getLastRow() - 1, 1);
      const values = sheet.getRange(2, 1, lastRow, headers.length).getValues();
      for (let r = 0; r < values.length; r++) {
        if (celdaATexto_(values[r][dniCol]) === dniValue) {
          const filaNum = r + 2;
          const idCol = indiceColumna_(headers, ["ID"]);
          const existingId = idCol >= 0 && values[r][idCol] ? celdaATexto_(values[r][idCol]) : "";
          const completados = completarVacios_(sheet, headers, values[r], filaNum, data);
          let warning = completados
            ? "Ya existía un registro con ese DNI. Se completaron los campos que faltaban."
            : "Ya existía un registro con ese DNI. Se conservó el anterior.";

          const fotoCol = indiceColumna_(headers, ["Foto de perfil"]);
          if (foto && fotoCol >= 0 && !celdaATexto_(values[r][fotoCol]) && (data.nombre || data.apellido)) {
            try {
              const folder = DriveApp.getFolderById(props.getProperty("DRIVE_FOLDER_ID"));
              const link = uploadPhoto_(
                folder,
                existingId || dniValue,
                [data.apellido, data.nombre].filter(Boolean).join(" "),
                foto,
              );
              sheet.getRange(filaNum, fotoCol + 1).setValue(link);
            } catch (err) {
              warning += " La foto no pudo subirse.";
            }
          }

          return respond_({ ok: true, id: existingId, warning: warning });
        }
      }
    }
    const id = nextId_();
    const row = buildRow_(headers, data, id);
    sheet.appendRow(row);
    const rowNumber = sheet.getLastRow();

    let warning = "";
    if (foto && (data.nombre || data.apellido)) {
      try {
        const folder = DriveApp.getFolderById(props.getProperty("DRIVE_FOLDER_ID"));
        const link = uploadPhoto_(folder, id, [data.apellido, data.nombre].filter(Boolean).join(" "), foto);
        const idx = indiceColumna_(headers, ["Foto de perfil"]);
        if (idx >= 0) {
          sheet.getRange(rowNumber, idx + 1).setValue(link);
        }
      } catch (err) {
        warning = "El perfil se guardó, pero la foto no pudo subirse.";
      }
    }

    return respond_({ ok: true, id: id, warning: warning || undefined });
  } catch (err) {
    return respond_({ ok: false, message: "No pudimos guardar tu registro. Intentalo de nuevo." });
  }
}

function nextId_() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) {
    throw new Error("LOCK_TIMEOUT");
  }
  try {
    const sheet = obtenerHoja_();
    const lastRow = sheet.getLastRow();
    const headers = headersDeHoja_(sheet);
    const idCol = indiceColumna_(headers, ["ID"]);
    let maxNum = 0;
    if (lastRow > 1 && idCol >= 0) {
      const values = sheet.getRange(2, idCol + 1, lastRow - 1, 1).getValues();
      for (let i = 0; i < values.length; i++) {
        const idStr = celdaATexto_(values[i][0]);
        if (!idStr) continue;
        const match = idStr.match(/^FL[-_ ]?(\d+)$/i);
        if (match) {
          const num = parseInt(match[1], 10);
          if (!isNaN(num) && num > maxNum) maxNum = num;
        }
      }
    }
    const props = PropertiesService.getScriptProperties();
    const lastProp = parseInt(props.getProperty("lastFlNumber") || "0", 10) || 0;
    const n = Math.max(maxNum, lastProp) + 1;
    props.setProperty("lastFlNumber", String(n));
    return ID_PREFIX_ + "-" + String(n).padStart(3, "0");
  } finally {
    lock.releaseLock();
  }
}


function indiceNormalizadoDeHeaders_(headers) {
  const mapa = new Map();
  for (let i = 0; i < headers.length; i++) {
    const clave = normalizarHeader_(headers[i]);
    if (clave && !mapa.has(clave)) mapa.set(clave, i);
  }
  return mapa;
}

function buildRow_(headers, data, id) {
  const row = new Array(headers.length).fill("");
  const porNombre = indiceNormalizadoDeHeaders_(headers);
  const col = (name) => {
    const i = porNombre.get(normalizarHeader_(name));
    return i === undefined ? -1 : i;
  };
  const set = (name, value) => {
    const i = col(name);
    if (i >= 0) row[i] = value;
  };

  set("ID", id);
  set("Estado", "PENDIENTE");
  set("Fecha registro", Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyy-MM-dd HH:mm:ss"));

  const sinColumna = [];
  for (const entry of FIELD_MAP_) {
    if (col(entry[1]) < 0) sinColumna.push(entry[1]);
    set(entry[1], valueFor_(entry[2], entry[0], data));
  }

  for (const entry of INTERNAL_MAP_) {
    if (col(entry[0]) < 0) sinColumna.push(entry[0]);
    set(entry[0], entry[1]);
  }

  if (sinColumna.length) {
    console.error("Registro " + id + ": la planilla no tiene columna para -> " + sinColumna.join(" | "));
  }

  let last = row.length - 1;
  while (last >= 0 && (row[last] === "" || row[last] == null)) last--;
  return row.slice(0, last + 1);
}

// Completa en una fila existente solo las celdas vacías, sin pisar lo ya
// guardado. Así un reenvío del formulario recupera datos en lugar de perderlos.
function completarVacios_(sheet, headers, fila, filaNum, data) {
  const porNombre = indiceNormalizadoDeHeaders_(headers);
  let completados = 0;
  for (const entry of FIELD_MAP_) {
    const i = porNombre.get(normalizarHeader_(entry[1]));
    if (i === undefined) continue;
    if (celdaATexto_(fila[i]) !== "") continue;
    const valor = valueFor_(entry[2], entry[0], data);
    if (!valor) continue;
    sheet.getRange(filaNum, i + 1).setValue(valor);
    completados++;
  }
  if (completados) {
    console.log("Fila " + filaNum + ": se completaron " + completados + " campos que estaban vacíos.");
  }
  return completados;
}

function valueFor_(type, field, data) {
  if (type === "multi") {
    const list = Array.isArray(data[field]) ? data[field] : [];
    return list.map((code) => labelFor_(field, code)).filter(Boolean).join(", ");
  }
  if (type === "single") {
    return labelFor_(field, data[field]);
  }
  if (type === "zonas") {
    return buildZonas_(data);
  }
  return String(data[field] == null ? "" : data[field]).trim();
}

function buildZonas_(data) {
  const list = Array.isArray(data["zonas"]) ? data["zonas"] : [];
  const ciudad = String(data["zonas_interior"] == null ? "" : data["zonas_interior"]).trim();
  return list
    .map((code) => {
      const label = labelFor_("zonas", code);
      if (code === "interior" && ciudad) return "Interior - " + ciudad;
      return label;
    })
    .filter(Boolean)
    .join(", ");
}

function labelFor_(field, code) {
  const map = LABELS_[field];
  if (!map || code == null || code === "") return "";
  const value = String(code);
  return map[value] || value;
}

function uploadPhoto_(folder, id, nombre, foto) {
  const ext = EXT_BY_MIME_[foto.mime] || "jpg";
  const safeName = sanitizeFileName_(nombre);
  const blob = Utilities.newBlob(foto.bytes, foto.mime, id + "-" + safeName + "." + ext);
  const file = folder.createFile(blob);
  return "https://drive.google.com/file/d/" + file.getId() + "/view";
}

function sanitizeFileName_(value) {
  return String(value)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "foto";
}

function respond_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}



