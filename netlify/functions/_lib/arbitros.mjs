const CAMPOS_ARBITRO = [
  { key: "id", aliases: ["ID"] },
  { key: "estado", aliases: ["Estado"] },
  { key: "fechaRegistro", aliases: ["Fecha registro", "Fecha de registro"] },
  { key: "apellido", aliases: ["Apellido(s)", "Apellido", "Apellidos"] },
  { key: "nombre", aliases: ["Nombre(s)", "Nombre", "Nombres"] },
  { key: "nombreYApellido", aliases: ["Nombre y apellido", "Nombre y apellidos"] },
  { key: "dni", aliases: ["DNI"] },
  { key: "fechaNacimiento", aliases: ["Fecha de nacimiento", "Fecha nacimiento"] },
  { key: "whatsapp", aliases: ["WhatsApp", "Whatsapp", "Telefono"] },
  { key: "email", aliases: ["Email", "E-mail", "Correo electronico"] },
  { key: "instagram", aliases: ["Instagram", "Insta"] },
  { key: "foto", aliases: ["Foto de perfil", "Foto", "Foto perfil"] },
  { key: "experiencia", aliases: ["¿Hace cuánto arbitrás?"] },
  { key: "certificacion", aliases: ["¿Tenés título o certificación de árbitro?"] },
  { key: "certificacionCual", aliases: ["¿Cuál es tu título o certificación?"] },
  { key: "certificacionFormacion", aliases: ["¿Dónde te formaste?"] },
  { key: "torneos", aliases: ["¿Con qué torneos, ligas o competencias trabajaste?"] },
  { key: "partidosMes", aliases: ["¿Cuántos partidos arbitrás aproximadamente por mes?"] },
  { key: "modalidades", aliases: ["¿Qué modalidades arbitrás?"] },
  { key: "categorias", aliases: ["¿Qué categorías arbitrás?"] },
  { key: "zonas", aliases: ["¿En qué zonas podés trabajar?"] },
  { key: "transporte", aliases: ["¿Cómo te movés normalmente?"] },
  { key: "dias", aliases: ["¿Qué días solés tener disponibilidad?"] },
  { key: "horarios", aliases: ["¿En qué horarios?"] },
  { key: "urgencia", aliases: ["¿Aceptás convocatorias con poca anticipación?"] },
  { key: "anticipacion", aliases: ["Anticipación mínima habitual"] },
  { key: "indumentaria", aliases: ["¿Contás con indumentaria adecuada para arbitrar?"] },
  { key: "elementos", aliases: ["¿Qué elementos de arbitraje tenés?"] },
  { key: "honorarios", aliases: ["¿Cuánto cobrás habitualmente por partido?"] },
  { key: "adicional", aliases: ["¿Aceptás un adicional por urgencia?"] },
  { key: "adicionalMonto", aliases: ["¿Qué adicional considerás razonable?"] },
  { key: "urgentesFechalista", aliases: ["¿Querés recibir convocatorias urgentes de FechaLista?"] },
  { key: "descripcion", aliases: ["Contanos brevemente sobre vos como árbitro"] },
  { key: "partidosFechaLista", aliases: ["Partidos FechaLista"] },
  { key: "asistencias", aliases: ["Asistencias"] },
  { key: "cancelaciones", aliases: ["Cancelaciones"] },
  { key: "noAsistencias", aliases: ["No asistencias", "No se presentó", "No se presento"] },
  { key: "urgencias", aliases: ["Urgencias", "Urgencias cubiertas"] },
  { key: "calificacion", aliases: ["Calificación promedio"] },
  { key: "ultimoFeedback", aliases: ["Último feedback", "Ultimo feedback"] },
  { key: "notasInternas", aliases: ["Notas internas"] },
];

const ALIASES_NORMALIZADOS = CAMPOS_ARBITRO.map((campo) => ({
  key: campo.key,
  aliases: campo.aliases.map(normalizarHeader),
}));

const CLAVES_DERIVADAS = [
  "nombreCompleto",
  "fotoUrl",
  "fotoDriveUrl",
  "busqueda",
  "zonasList",
  "modalidadesList",
  "categoriasList",
  "diasList",
  "horariosList",
  "elementosList",
  "transporteList",
];

const CAMPOS_SIN_MAPEAR = new Set(
  ALIASES_NORMALIZADOS.flatMap(({ aliases }) => aliases),
);

function normalizarHeader(valor) {
  return String(valor == null ? "" : valor)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

function aTexto(valor) {
  if (valor == null) return "";
  if (typeof valor === "string") return valor.trim();
  if (typeof valor === "number") return Number.isFinite(valor) ? String(valor) : "";
  if (typeof valor === "boolean") return valor ? "Sí" : "No";
  return String(valor).trim();
}

function separarLista(valor) {
  return aTexto(valor)
    .split(",")
    .map((parte) => parte.trim())
    .filter(Boolean);
}

function esLinkDrive(valor) {
  return /drive\.google\.com/i.test(valor);
}

function driveFileId(valor) {
  const crudo = aTexto(valor);
  if (!crudo) return "";
  const porPath = crudo.match(/\/file\/d\/([a-zA-Z0-9_-]{10,})/);
  if (porPath) return porPath[1];
  const porQuery = crudo.match(/[?&]id=([a-zA-Z0-9_-]{10,})/);
  if (porQuery) return porQuery[1];
  const porOpen = crudo.match(/\/open\?id=([a-zA-Z0-9_-]{10,})/);
  if (porOpen) return porOpen[1];
  if (/^[a-zA-Z0-9_-]{20,}$/.test(crudo)) return crudo;
  return "";
}

export function fotoUrlDesdeCelda(valor) {
  const crudo = aTexto(valor);
  if (!crudo) return "";
  if (!/^https?:\/\//i.test(crudo)) return "";
  if (esLinkDrive(crudo)) {
    const id = driveFileId(crudo);
    if (!id) return "";
    return `https://drive.google.com/thumbnail?id=${id}&sz=w600`;
  }
  return crudo;
}

function indiceNormalizado(fila) {
  const indice = new Map();
  for (const [header, valor] of Object.entries(fila || {})) {
    const clave = normalizarHeader(header);
    if (!clave) continue;
    const texto = aTexto(valor);
    if (texto && !indice.has(clave)) indice.set(clave, texto);
  }
  return indice;
}

function filtrarHeadersNoMapeados(headers) {
  return (headers || []).filter((h) => {
    const clave = normalizarHeader(h);
    return clave && !CAMPOS_SIN_MAPEAR.has(clave);
  });
}

function normalizarFila(fila) {
  const indice = indiceNormalizado(fila);
  const arbitro = {};

  for (const { key, aliases } of ALIASES_NORMALIZADOS) {
    for (const alias of aliases) {
      const valor = indice.get(alias);
      if (valor) {
        arbitro[key] = valor;
        break;
      }
    }
    if (!(key in arbitro)) arbitro[key] = "";
  }

  const partes = [arbitro.apellido, arbitro.nombre].filter(Boolean);
  arbitro.nombreCompleto =
    partes.length > 0 ? partes.join(" ") : aTexto(arbitro.nombreYApellido);

  arbitro.fotoDriveUrl = /^https?:\/\//i.test(arbitro.foto) ? arbitro.foto : "";
  arbitro.fotoUrl = fotoUrlDesdeCelda(arbitro.foto);

  arbitro.zonasList = separarLista(arbitro.zonas);
  arbitro.modalidadesList = separarLista(arbitro.modalidades);
  arbitro.categoriasList = separarLista(arbitro.categorias);
  arbitro.diasList = separarLista(arbitro.dias);
  arbitro.horariosList = separarLista(arbitro.horarios);
  arbitro.elementosList = separarLista(arbitro.elementos);
  arbitro.transporteList = separarLista(arbitro.transporte);

  arbitro.busqueda = [
    arbitro.nombreCompleto,
    arbitro.nombreYApellido,
    arbitro.dni,
    arbitro.id,
    arbitro.email,
    arbitro.whatsapp,
    arbitro.zonas,
    arbitro.modalidades,
    arbitro.categorias,
    arbitro.estado,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  for (const clave of CLAVES_DERIVADAS) {
    if (!(clave in arbitro)) arbitro[clave] = "";
  }

  return arbitro;
}

function compararArbitros(a, b) {
  const porNombre = a.nombreCompleto.localeCompare(b.nombreCompleto, "es");
  if (porNombre !== 0) return porNombre;
  return String(a.id).localeCompare(String(b.id), "es", { numeric: true });
}

export function arbitrosDesdeRespuesta(data) {
  const filas = Array.isArray(data && data.arbitros) ? data.arbitros : [];
  const arbitros = filas.map(normalizarFila).filter((a) => a.nombreCompleto || a.dni || a.id);
  arbitros.sort(compararArbitros);
  return arbitros;
}

export function estadosDesdeArbitros(arbitros) {
  const set = new Set();
  for (const arbitro of arbitros) {
    const estado = aTexto(arbitro.estado);
    if (estado) set.add(estado);
  }
  return [...set].sort((a, b) => a.localeCompare(b, "es"));
}

export function headersNoMapeados(headers) {
  return filtrarHeadersNoMapeados(headers);
}

export { CAMPOS_ARBITRO };
