import { createHmac, timingSafeEqual } from "node:crypto";

/* ------------------------------------------------------------------ *
 * Propuestas: helpers compartidos entre admin-propuestas.mjs
 * (creación/firma) y propuesta.mjs (resolución/máscara).
 *
 * La propuesta NO se guarda en ningún lado: el token ES la propuesta.
 * Contiene el partido + los IDs de árbitros firmados con HMAC-SHA256
 * usando un secreto que vive solo en el entorno de las funciones.
 *
 * Los datos de los árbitros se leen SIEMPRE en vivo de Google Sheets al
 * resolver, y la máscara `enmascararArbitros` es la única lista blanca de
 * la frontera pública. La fecha de nacimiento jamás sale del backend: acá
 * se convierte en `edad` antes de responder.
 * ------------------------------------------------------------------ */

const SECRET_ENV = "PROP_TOKEN_SECRET";
const WHATSAPP_ENV = "FECHA_LISTA_WHATSAPP";
const SITIO_POR_DEFECTO = "https://fechalista.netlify.app";
const VERSION_DOCUMENTO = 1;

export const MIN_ARBITROS = 1;
export const MAX_ARBITROS = 15;

export const CANTIDAD_PARTIDOS_MAX = 50;

export const LIMITES_CAMPO = {
  torneo: 60,
  fecha: 10,
  hora: 5,
  zona: 90,
  lugar: 90,
  modalidad: 70,
  categoria: 70,
  cantidad: 2,
  duracion: 40,
  honorario: 40,
  observaciones: 300,
};

export function secretoPropuestas() {
  return String(process.env[SECRET_ENV] || "");
}

export function whatsappFechaLista() {
  return (process.env[WHATSAPP_ENV] || "").replace(/\D/g, "");
}

export function urlSitio() {
  return String(process.env.URL || "").trim() || SITIO_POR_DEFECTO;
}

export function urlPropuesta(token) {
  return `${urlSitio().replace(/\/$/, "")}/propuesta/${token}`;
}

/* ------------------------------------------------------------------ */
/* Token                                                               */
/* ------------------------------------------------------------------ */

function texto(valor, maximo) {
  const limpio = String(valor == null ? "" : valor).trim();
  return maximo ? limpio.slice(0, maximo) : limpio;
}

/**
 * Normaliza y valida el partido recibido desde /admin.
 * Devuelve `{ partido }` o `{ error }`.
 */
export function validarYNormalizarPartido(raw) {
  const fuente = raw && typeof raw === "object" ? raw : {};

  const fecha = texto(fuente.fecha, LIMITES_CAMPO.fecha);
  const hora = texto(fuente.hora, LIMITES_CAMPO.hora);
  const zona = texto(fuente.zona, LIMITES_CAMPO.zona);
  const modalidad = texto(fuente.modalidad, LIMITES_CAMPO.modalidad);
  const categoria = texto(fuente.categoria, LIMITES_CAMPO.categoria);

  if (!fecha) return { error: "La fecha del partido es obligatoria." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) {
    return { error: "La fecha del partido no tiene un formato válido." };
  }
  const probe = new Date(`${fecha}T00:00:00Z`);
  if (
    Number.isNaN(probe.getTime()) ||
    probe.toISOString().slice(0, 10) !== fecha
  ) {
    return { error: "La fecha del partido no es una fecha real." };
  }

  if (!hora) return { error: "La hora del partido es obligatoria." };
  if (!/^\d{2}:\d{2}$/.test(hora)) {
    return { error: "La hora del partido no tiene un formato válido." };
  }
  const [hh, mm] = hora.split(":").map((x) => Number(x));
  if (hh > 23 || mm > 59) return { error: "La hora del partido no es válida." };

  if (!zona) return { error: "La zona o localidad es obligatoria." };
  if (!modalidad) return { error: "La modalidad es obligatoria." };
  if (!categoria) return { error: "La categoría es obligatoria." };

  const cantidad = texto(fuente.cantidad);
  if (!/^\d{1,2}$/.test(cantidad)) {
    return { error: "La cantidad de partidos debe ser un número entre 1 y 50." };
  }
  const cantidadNum = Number(cantidad);
  if (cantidadNum < 1 || cantidadNum > CANTIDAD_PARTIDOS_MAX) {
    return { error: `La cantidad de partidos debe ser un número entre 1 y ${CANTIDAD_PARTIDOS_MAX}.` };
  }

  const urgencia =
    fuente.urgencia === true ||
    fuente.urgencia === 1 ||
    ["Si", "Sí", "si", "sí", "1", "true"].includes(String(fuente.urgencia));

  return {
    partido: {
      torneo: texto(fuente.torneo, LIMITES_CAMPO.torneo),
      fecha,
      hora,
      zona,
      lugar: texto(fuente.lugar, LIMITES_CAMPO.lugar),
      modalidad,
      categoria,
      cantidad: String(cantidadNum),
      duracion: texto(fuente.duracion, LIMITES_CAMPO.duracion),
      honorario: texto(fuente.honorario, LIMITES_CAMPO.honorario),
      urgencia,
      observaciones: texto(fuente.observaciones, LIMITES_CAMPO.observaciones),
    },
  };
}

/**
 * Normaliza y valida la lista de IDs de árbitros.
 * Devuelve `{ ids }` (sin duplicados, en orden) o `{ error }`.
 */
export function validarIds(raw) {
  if (!Array.isArray(raw)) return { error: "No llegó la lista de árbitros." };
  const vistos = new Set();
  const ids = [];
  for (const id of raw) {
    const limpio = texto(id, 20);
    if (!limpio) continue;
    if (!/^[A-Za-z0-9._-]{2,20}$/.test(limpio)) {
      return { error: "Hay un ID de árbitro con formato inválido." };
    }
    if (!vistos.has(limpio)) {
      vistos.add(limpio);
      ids.push(limpio);
    }
  }
  if (ids.length < MIN_ARBITROS) {
    return { error: `Elegí entre ${MIN_ARBITROS} y ${MAX_ARBITROS} árbitros.` };
  }
  if (ids.length > MAX_ARBITROS) {
    return { error: `Una propuesta admite hasta ${MAX_ARBITROS} árbitros.` };
  }
  return { ids };
}

export function documentoPropuesta(partido, ids) {
  return { v: VERSION_DOCUMENTO, t: partido, a: ids };
}

export function firmarDocumento(doc) {
  const payload = Buffer.from(JSON.stringify(doc), "utf8");
  const firma = createHmac("sha256", secretoPropuestas())
    .update(payload)
    .digest("base64url");
  return `${payload.toString("base64url")}.${firma}`;
}

/**
 * Verifica la firma y devuelve el documento decodificado, o `null` si el
 * token no es válido o fue alterado. Compara las firmas en tiempo
 * constante.
 */
export function verificarToken(token) {
  const secreto = secretoPropuestas();
  if (!secreto || typeof token !== "string") return null;

  const punto = token.lastIndexOf(".");
  if (punto <= 0 || punto === token.length - 1) return null;

  const payloadB64 = token.slice(0, punto);
  const firmaRecibida = token.slice(punto + 1);

  let payload;
  try {
    payload = Buffer.from(payloadB64, "base64url");
  } catch {
    return null;
  }
  if (payload.length === 0) return null;

  // Firma sobre los bytes exactos: exigimos que el base64url sea canónico.
  // Sin esto, agregar caracteres al final del payload no cambia los bytes
  // decodificados y un token adulterado pasaría la verificación.
  if (payload.toString("base64url") !== payloadB64) return null;

  const firmaEsperada = createHmac("sha256", secreto).update(payload).digest("base64url");
  if (firmaRecibida.length !== firmaEsperada.length) return null;

  const a = Buffer.from(firmaRecibida, "latin1");
  const b = Buffer.from(firmaEsperada, "latin1");
  if (!timingSafeEqual(a, b)) return null;

  let doc;
  try {
    doc = JSON.parse(payload.toString("utf8"));
  } catch {
    return null;
  }

  if (
    !doc ||
    doc.v !== VERSION_DOCUMENTO ||
    !doc.t ||
    typeof doc.t !== "object" ||
    !Array.isArray(doc.a)
  ) {
    return null;
  }
  return doc;
}

/* ------------------------------------------------------------------ */
/* Máscara pública                                                     */
/* ------------------------------------------------------------------ */

// Único conjunto de claves que puede ver un organizador. Espejo de
// RefereeDatosPublicos en src/lib/arbitros/perfil.ts.
const CLAVES_PUBLICAS = [
  "id",
  "nombre",
  "apellido",
  "nombreCompleto",
  "nombreYApellido",
  "fotoUrl",
  "edad",
  "calificacion",
  "partidosFechaLista",
  "asistencias",
  "cancelaciones",
  "noAsistencias",
  "urgencias",
  "zonasList",
  "zonas",
  "modalidadesList",
  "modalidades",
  "categoriasList",
  "categorias",
  "transporteList",
  "transporte",
  "experiencia",
  "certificacionCual",
  "certificacionFormacion",
  "torneos",
  "descripcion",
  "instagram",
  "ultimoFeedback",
];

// Espejo de edadDesde() en perfil.ts: yyyy-MM-dd o dd/mm/aaaa.
export function edadDesde(valor, hoy = new Date()) {
  const crudo = String(valor ?? "").trim();
  if (!crudo) return null;
  let anio;
  let mes;
  let dia;
  const iso = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/.exec(crudo);
  if (iso) {
    anio = Number(iso[1]);
    mes = Number(iso[2]);
    dia = Number(iso[3]);
  } else {
    const lat = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(crudo);
    if (!lat) return null;
    dia = Number(lat[1]);
    mes = Number(lat[2]);
    anio = Number(lat[3]);
  }
  if (anio < 1900 || anio > 2100 || mes < 1 || mes > 12 || dia < 1 || dia > 31) return null;
  const probe = new Date(Date.UTC(anio, mes - 1, dia));
  if (
    probe.getUTCFullYear() !== anio ||
    probe.getUTCMonth() !== mes - 1 ||
    probe.getUTCDate() !== dia
  ) {
    return null;
  }
  let edad = hoy.getFullYear() - anio;
  const mm = hoy.getMonth() + 1;
  const dd = hoy.getDate();
  if (mm < mes || (mm === mes && dd < dia)) edad -= 1;
  return edad >= 0 && edad <= 120 ? edad : null;
}

/**
 * Proyecta árbitros normalizados a la lista blanca pública. Las claves que
 * no están en CLAVES_PUBLICAS (dni, whatsapp, email, fechaNacimiento,
 * fotoDriveUrl, notasInternas, busqueda, estado, disponibilidad...) nunca
 * se copian. Reemplaza la fecha de nacimiento por la edad calculada.
 */
export function enmascararArbitros(arbitros) {
  return arbitros.map((arbitro) => {
    const publico = { edad: edadDesde(arbitro.fechaNacimiento) };
    for (const clave of CLAVES_PUBLICAS) {
      const valor = arbitro[clave];
      if (valor !== undefined && valor !== null && valor !== "") {
        publico[clave] = valor;
      }
    }
    return publico;
  });
}