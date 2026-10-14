import type { Arbitro } from "../admin/campos";

/* ------------------------------------------------------------------ *
 * Capa de datos pura.
 *
 * Sin DOM, sin fetch, sin conocimiento de Google Sheets ni de la
 * pantalla /admin. Solo transforma filas de la hoja en objetos con
 * forma estable.
 *
 * La frontera público / privado se define acá y en ningún otro lado:
 * `perfilPublicoDe()` es una lista blanca explícita. Los campos
 * privados (dni, fechaNacimiento, whatsapp, email, notasInternas)
 * nunca se leen al construir un PerfilPublico, así que no pueden
 * llegar al componente visual ni ocultarse con CSS.
 * ------------------------------------------------------------------ */

/** Un número de historial. `null` significa que la hoja no tiene el dato. */
export interface Conteo {
  valor: number;
  texto: string;
}

/**
 * Contrato de red de un organizador (página pública /propuesta/:token).
 * La API pública devuelve EXACTAMENTE este conjunto de claves y nada más.
 *
 * La fecha de nacimiento no existe acá: la capa de red la convierte en
 * `edad` antes de salir del backend. Tampoco existen DNI, WhatsApp, email,
 * notas internas, fotoDriveUrl, estado ni busqueda. Si un campo no figura
 * en este tipo, es privado.
 */
export interface RefereeDatosPublicos {
  id?: string;
  nombre?: string;
  apellido?: string;
  nombreCompleto?: string;
  nombreYApellido?: string;
  fotoUrl?: string;
  edad?: number | null;
  calificacion?: string;
  partidosFechaLista?: string;
  asistencias?: string;
  cancelaciones?: string;
  noAsistencias?: string;
  urgencias?: string;
  zonas?: string;
  zonasList?: string[];
  modalidades?: string;
  modalidadesList?: string[];
  categorias?: string;
  categoriasList?: string[];
  transporte?: string;
  transporteList?: string[];
  experiencia?: string;
  certificacionCual?: string;
  certificacionFormacion?: string;
  torneos?: string;
  descripcion?: string;
  instagram?: string;
  ultimoFeedback?: string;
}

/** Datos que un organizador puede ver. Base del /propuesta/:token. */
export interface PerfilPublico {
  id: string;
  nombre: string;
  iniciales: string;
  fotoUrl: string | null;
  edad: number | null;

  calificacion: number | null;

  partidos: Conteo | null;
  asistencias: Conteo | null;
  cancelaciones: Conteo | null;
  inasistencias: Conteo | null;
  urgencias: Conteo | null;

  zonas: string[];
  modalidades: string[];
  categorias: string[];
  movilidad: string[];

  experiencia: string;
  formacion: string[];
  trayectoria: string;
  descripcion: string;

  instagram: string | null;
  ultimaResena: string | null;
}

/** Datos que nunca salen del panel administrativo. */
export interface DatosInternos {
  id: string;
  estado: string;
  fechaRegistro: string;
  dni: string;
  fechaNacimiento: string;
  whatsapp: string;
  urlWhatsapp: string | null;
  email: string;
  notasInternas: string;
  fotoDriveUrl: string;
}

/* ------------------------------------------------------------------ */
/* Helpers de lectura                                                   */
/* ------------------------------------------------------------------ */

const texto = (valor: unknown): string => String(valor ?? "").trim();

const RE_ISO = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/;
const RE_LATAM = /^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/;

interface PartesFecha {
  anio: number;
  mes: number;
  dia: number;
}

function fechaValida(anio: number, mes: number, dia: number): PartesFecha | null {
  if (anio < 1900 || anio > 2100) return null;
  if (mes < 1 || mes > 12) return null;
  if (dia < 1 || dia > 31) return null;
  const probe = new Date(Date.UTC(anio, mes - 1, dia));
  if (
    probe.getUTCFullYear() !== anio ||
    probe.getUTCMonth() !== mes - 1 ||
    probe.getUTCDate() !== dia
  ) {
    return null;
  }
  return { anio, mes, dia };
}

/** Acepta `yyyy-MM-dd` (input date y GAS), `dd/mm/aaaa` (carga manual) y `yyyy/MM/dd`. */
function partesFecha(valor: string): PartesFecha | null {
  const crudo = texto(valor);
  if (!crudo) return null;
  const iso = RE_ISO.exec(crudo);
  if (iso) return fechaValida(Number(iso[1]), Number(iso[2]), Number(iso[3]));
  const latam = RE_LATAM.exec(crudo);
  if (latam) return fechaValida(Number(latam[3]), Number(latam[2]), Number(latam[1]));
  return null;
}

/** Edad cumplida hoy. `null` si la fecha no existe o no se puede leer. */
export function edadDesde(valor: string, hoy: Date = new Date()): number | null {
  const partes = partesFecha(valor);
  if (!partes) return null;
  let edad = hoy.getFullYear() - partes.anio;
  const mes = hoy.getMonth() + 1;
  const dia = hoy.getDate();
  if (mes < partes.mes || (mes === partes.mes && dia < partes.dia)) edad -= 1;
  return edad >= 0 && edad <= 120 ? edad : null;
}

/** Lee un contador de historial sin inventar valores. */
export function conteoDe(valor: unknown): Conteo | null {
  const crudo = texto(valor);
  if (!crudo) return null;
  const match = /-?\d+/.exec(crudo);
  if (!match) return null;
  const valorNum = Number.parseInt(match[0], 10);
  if (!Number.isFinite(valorNum) || valorNum < 0) return null;
  return { valor: valorNum, texto: /^\d+$/.test(crudo) ? String(valorNum) : crudo };
}

/** Calificación promedio en escala 0-5. `null` = sin calificaciones. */
export function promedioDe(valor: unknown): number | null {
  const crudo = texto(valor).replace(",", ".");
  if (!crudo) return null;
  const match = /(\d+(?:\.\d+)?)/.exec(crudo);
  if (!match) return null;
  const numero = Number.parseFloat(match[1]!);
  if (!Number.isFinite(numero) || numero < 0 || numero > 5) return null;
  return Math.round(numero * 10) / 10;
}

/** Normaliza `@usuario`, `usuario` o una URL de Instagram a una URL segura. */
export function instagramDe(valor: unknown): string | null {
  const crudo = texto(valor);
  if (!crudo) return null;
  const url = /^https?:\/\/(?:www\.)?instagram\.com\/([A-Za-z0-9._]{1,30})/i.exec(crudo);
  if (url) return `https://instagram.com/${url[1]}`;
  const usuario = crudo.replace(/^@/, "").trim();
  if (!/^[A-Za-z0-9._]{1,30}$/.test(usuario)) return null;
  return `https://instagram.com/${usuario}`;
}

export function inicialesDe(nombre: string): string {
  const partes = texto(nombre).split(/\s+/).filter(Boolean);
  const primera = partes[0];
  if (!primera) return "—";
  const segunda = partes[1];
  if (!segunda) return primera.slice(0, 2).toUpperCase();
  return (primera[0]! + segunda[0]!).toUpperCase();
}

function lista(arbitro: RefereeDatosPublicos, claveLista: string, claveCruda: string): string[] {
  const directa = arbitro[claveLista as keyof RefereeDatosPublicos];
  if (Array.isArray(directa)) {
    const limpia = directa.map(texto).filter(Boolean);
    if (limpia.length > 0) return limpia;
  }
  return texto(arbitro[claveCruda as keyof RefereeDatosPublicos])
    .split(",")
    .map((parte) => parte.trim())
    .filter(Boolean);
}

function nombrePublico(arbitro: RefereeDatosPublicos): string {
  const nombre = texto(arbitro.nombre);
  const apellido = texto(arbitro.apellido);
  if (nombre && apellido) return `${nombre} ${apellido}`;
  return nombre || apellido || texto(arbitro.nombreCompleto) || texto(arbitro.nombreYApellido);
}

/* ------------------------------------------------------------------ */
/* Proyecciones                                                         */
/* ------------------------------------------------------------------ */

/**
 * Lista blanca. Lee únicamente los campos que un organizador puede ver.
 * Si un campo no está en este bloque, no existe en el objeto resultante.
 *
 * Recibe `RefereeDatosPublicos`: la fecha de nacimiento nunca viaja, el
 * backend público entrega `edad` ya calculada. El panel /admin pasa un
 * `Arbitro` completo vía `perfilPublicoDesdeArbitro()`, que calcula la edad
 * antes de llamar acá.
 */
export function perfilPublicoDe(arbitro: RefereeDatosPublicos): PerfilPublico {
  const nombre = nombrePublico(arbitro);
  const formacion = [texto(arbitro.certificacionCual), texto(arbitro.certificacionFormacion)].filter(
    Boolean,
  );

  const edad =
    typeof arbitro.edad === "number" && Number.isFinite(arbitro.edad) && arbitro.edad > 0
      ? arbitro.edad
      : null;

  return {
    id: texto(arbitro.id),
    nombre,
    iniciales: inicialesDe(nombre),
    fotoUrl: texto(arbitro.fotoUrl) || null,
    edad,

    calificacion: promedioDe(arbitro.calificacion),

    partidos: conteoDe(arbitro.partidosFechaLista),
    asistencias: conteoDe(arbitro.asistencias),
    cancelaciones: conteoDe(arbitro.cancelaciones),
    inasistencias: conteoDe(arbitro.noAsistencias),
    urgencias: conteoDe(arbitro.urgencias),

    zonas: lista(arbitro, "zonasList", "zonas"),
    modalidades: lista(arbitro, "modalidadesList", "modalidades"),
    categorias: lista(arbitro, "categoriasList", "categorias"),
    movilidad: lista(arbitro, "transporteList", "transporte"),

    experiencia: texto(arbitro.experiencia),
    formacion,
    trayectoria: texto(arbitro.torneos),
    descripcion: texto(arbitro.descripcion),

    instagram: instagramDe(arbitro.instagram),
    ultimaResena: texto(arbitro.ultimoFeedback) || null,
  };
}

/**
 * Proyección desde un `Arbitro` completo (panel interno). Calcula la edad a
 * partir de la fecha de nacimiento y delega en `perfilPublicoDe`.
 */
export function perfilPublicoDesdeArbitro(arbitro: Arbitro, hoy: Date = new Date()): PerfilPublico {
  return perfilPublicoDe({ ...arbitro, edad: edadDesde(arbitro.fechaNacimiento, hoy) });
}

/** Datos administrativos. Nunca se le pasa al componente del card. */
export function datosInternosDe(arbitro: Arbitro): DatosInternos {
  const whatsapp = texto(arbitro.whatsapp);
  const digitos = whatsapp.replace(/\D/g, "");
  return {
    id: texto(arbitro.id),
    estado: texto(arbitro.estado),
    fechaRegistro: texto(arbitro.fechaRegistro),
    dni: texto(arbitro.dni),
    fechaNacimiento: texto(arbitro.fechaNacimiento),
    whatsapp,
    urlWhatsapp: digitos ? `https://wa.me/${digitos}` : null,
    email: texto(arbitro.email),
    notasInternas: texto(arbitro.notasInternas),
    fotoDriveUrl: texto(arbitro.fotoDriveUrl),
  };
}

/* ------------------------------------------------------------------ */
/* Resumen para el portapapeles                                        */
/* ------------------------------------------------------------------ */

function enumerar(valores: string[]): string {
  if (valores.length === 0) return "";
  if (valores.length === 1) return valores[0]!;
  return `${valores.slice(0, -1).join(", ")} y ${valores[valores.length - 1]!}`;
}

/** Texto plano del perfil público. No incluye ningún dato privado. */
export function resumenCopiable(perfil: PerfilPublico): string {
  const lineas: string[] = [`${perfil.nombre} — Árbitro FechaLista`];

  const cabecera: string[] = [];
  if (perfil.edad !== null) cabecera.push(`${perfil.edad} años`);
  if (perfil.calificacion !== null) cabecera.push(`${perfil.calificacion}/5`);
  if (perfil.partidos) cabecera.push(`${perfil.partidos.texto} partidos en FechaLista`);
  if (cabecera.length > 0) lineas.push(cabecera.join(" · "));

  const historial = [
    perfil.partidos ? `${perfil.partidos.texto} partidos` : "",
    perfil.asistencias ? `${perfil.asistencias.texto} asistencias` : "",
    perfil.cancelaciones ? `${perfil.cancelaciones.texto} cancelaciones` : "",
    perfil.inasistencias ? `${perfil.inasistencias.texto} inasistencias` : "",
    perfil.urgencias ? `${perfil.urgencias.texto} urgencias cubiertas` : "",
  ].filter(Boolean);
  if (historial.length > 0) lineas.push(`Historial: ${historial.join(" · ")}`);

  const detalle: [string, string][] = [
    ["Zonas", enumerar(perfil.zonas)],
    ["Modalidades", enumerar(perfil.modalidades)],
    ["Categorías", enumerar(perfil.categorias)],
    ["Movilidad", enumerar(perfil.movilidad)],
    ["Experiencia", perfil.experiencia],
    ["Formación", enumerar(perfil.formacion)],
    ["Torneos y competencias", perfil.trayectoria],
    ["Sobre el árbitro", perfil.descripcion],
  ];
  for (const [etiqueta, valor] of detalle) {
    if (valor) lineas.push(`${etiqueta}: ${valor}`);
  }

  if (perfil.instagram) lineas.push(`Instagram: ${perfil.instagram}`);
  if (perfil.ultimaResena) lineas.push(`Última reseña (experiencia en FechaLista): "${perfil.ultimaResena}"`);

  return lineas.join("\n");
}
