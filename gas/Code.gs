const SHEET_NAME_ = "ARBITROS";
const ID_PREFIX_ = "FL";
const MAX_PHOTO_BYTES_ = 5 * 1024 * 1024;
const ALLOWED_MIMES_ = ["image/jpeg", "image/png", "image/webp"];
const EXT_BY_MIME_ = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
const ACCION_LISTAR_ARBITROS_ = "listar-arbitros";
const MAX_IDS_CONSULTA_ = 100;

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

    if (accion !== ACCION_LISTAR_ARBITROS_) {
      return respond_({ ok: false, message: "Usá POST." });
    }

    const props = PropertiesService.getScriptProperties();
    const token = params.token;
    if (!token || token !== props.getProperty("APPS_SCRIPT_TOKEN")) {
      return respond_({ ok: false, message: "Acceso denegado" });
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
  const sheet = obtenerHoja_();
  const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn() || 1).getValues()[0];
  return headers.map(function (h) {
    return h == null ? "" : String(h).trim();
  });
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
  const idCol = headers.indexOf("ID");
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
    const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn() || 1).getValues()[0];
    const dniCol = headers.indexOf("DNI");
    const dniValue = String((data.dni || "") + "").trim();
    if (dniCol >= 0 && dniValue) {
      const lastRow = Math.max(sheet.getLastRow() - 1, 1);
      const values = sheet.getRange(2, 1, lastRow, headers.length).getValues();
      for (let r = 0; r < values.length; r++) {
        if (String(values[r][dniCol] == null ? "" : values[r][dniCol]).trim() === dniValue) {
          const idCol = headers.indexOf("ID");
          const existingId = idCol >= 0 && values[r][idCol] ? String(values[r][idCol]) : "";
          return respond_({ ok: true, id: existingId, warning: "Ya existía un registro con ese DNI. Se conservó el anterior." });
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
        const idx = headers.indexOf("Foto de perfil");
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
    const props = PropertiesService.getScriptProperties();
    const last = parseInt(props.getProperty("lastFlNumber") || "0", 10) || 0;
    const n = last + 1;
    props.setProperty("lastFlNumber", String(n));
    return ID_PREFIX_ + "-" + String(n).padStart(3, "0");
  } finally {
    lock.releaseLock();
  }
}

function buildRow_(headers, data, id) {
  const row = new Array(headers.length).fill("");
  const col = (name) => headers.indexOf(name);
  const set = (name, value) => {
    const i = col(name);
    if (i >= 0) row[i] = value;
  };

  set("ID", id);
  set("Estado", "PENDIENTE");
  set("Fecha registro", Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyy-MM-dd HH:mm:ss"));

  for (const entry of FIELD_MAP_) {
    set(entry[1], valueFor_(entry[2], entry[0], data));
  }

  for (const entry of INTERNAL_MAP_) {
    set(entry[0], entry[1]);
  }

  let last = row.length - 1;
  while (last >= 0 && (row[last] === "" || row[last] == null)) last--;
  return row.slice(0, last + 1);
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