import type { Conteo, PerfilPublico } from "./perfil";

/* ------------------------------------------------------------------ *
 * Capa de vista pura.
 *
 * Toma un PerfilPublico y devuelve HTML. No hace fetch, no toca el DOM,
 * no conoce Google Sheets ni /admin. Es el componente reutilizable:
 * hoy lo usa /admin/arbitros/:id, mañana /propuesta/:token.
 *
 * Toda clase empieza con `rpc-`. Los estilos viven en
 * src/styles/tarjeta-perfil.css, que importa cada página que lo necesita
 * (los estilos <style> de Astro están hasheados y no alcanzan al HTML
 * inyectado con innerHTML).
 * ------------------------------------------------------------------ */

export type VarianteTarjeta = "admin" | "propuesta";

export interface OpcionesTarjeta {
  variante?: VarianteTarjeta;
}

const ESCAPES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

export function escHtml(valor: unknown): string {
  return String(valor ?? "").replace(/[&<>"']/g, (c) => ESCAPES[c]!);
}

/* ------------------------------------------------------------------ */
/* Piezas                                                               */
/* ------------------------------------------------------------------ */

function ratingHTML(calificacion: number | null): string {
  if (calificacion === null) {
    return `<p class="rpc-rating rpc-rating--vacio">
      <span class="rpc-rating-texto">Sin calificaciones</span>
    </p>`;
  }
  const estrellas = Array.from({ length: 5 }, (_, i) => {
    const lleno = i < Math.round(calificacion);
    return `<span class="rpc-estrella${lleno ? "" : " rpc-estrella--vacia"}" aria-hidden="true">★</span>`;
  }).join("");
  return `<p class="rpc-rating" title="Calificación promedio en FechaLista">
    <span class="rpc-estrellas" aria-hidden="true">${estrellas}</span>
    <span class="rpc-rating-numero">${escHtml(calificacion.toFixed(1))}<span class="rpc-rating-escala"> / 5</span></span>
  </p>`;
}

function metaHTML(perfil: PerfilPublico): string {
  const partes: string[] = [];
  if (perfil.edad !== null) partes.push(`<span>${perfil.edad} años</span>`);
  if (perfil.partidos) {
    partes.push(`<span>${escHtml(perfil.partidos.texto)} jornadas en FechaLista</span>`);
  } else {
    partes.push(`<span class="rpc-meta--vacio">Sin jornadas en FechaLista todavía</span>`);
  }
  return `<p class="rpc-meta">${partes.join(`<span class="rpc-meta-sep" aria-hidden="true">·</span>`)}</p>`;
}

const ICONO_ZONA =
  '<svg class="rpc-ico" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>';
const ICONO_BOTA =
  '<svg class="rpc-ico" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="m12 7 2.5 5-2.5 5-2.5-5Z"/></svg>';
const ICONO_AUTO =
  '<svg class="rpc-ico" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 17h14M4 17v2M20 17v2M6 13l1.5-4.5A2 2 0 0 1 9.4 7h5.2a2 2 0 0 1 1.9 1.5L18 13"/><path d="M4 13h16v4H4z"/></svg>';
const ICONO_ETIQUETA =
  '<svg class="rpc-ico" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.6 13.4 12 22l-9-9V4h9l8.6 8.6a1.4 1.4 0 0 1 0 2Z"/><circle cx="7.5" cy="7.5" r="1.3"/></svg>';
const ICONO_INSTAGRAM =
  '<svg class="rpc-ico" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1"/></svg>';

function chipsHTML(valores: string[]): string {
  return valores.map((v) => `<span class="chip">${escHtml(v)}</span>`).join("");
}

function datoHTML(icono: string, etiqueta: string, valores: string[]): string {
  if (valores.length === 0) return "";
  return `<li class="rpc-dato">
    <span class="rpc-dato-ico" aria-hidden="true">${icono}</span>
    <span class="rpc-dato-label">${escHtml(etiqueta)}</span>
    <span class="rpc-chips">${chipsHTML(valores)}</span>
  </li>`;
}

function fotoHTML(perfil: PerfilPublico): string {
  // El contenedor nombra la imagen; el <img> es decorativo para no duplicar
  // el anuncio en lectores de pantalla.
  const imagen = perfil.fotoUrl
    ? `<img class="rpc-foto-img" data-rpc-foto src="${escHtml(perfil.fotoUrl)}"
        alt="" width="120" height="120" loading="lazy" decoding="async" />`
    : "";
  return `<div class="rpc-foto" role="img" aria-label="Foto de ${escHtml(perfil.nombre)}">
    <span class="rpc-iniciales" aria-hidden="true">${escHtml(perfil.iniciales)}</span>
    ${imagen}
  </div>`;
}

function instagramHTML(perfil: PerfilPublico): string {
  if (!perfil.instagram) return "";
  const usuario = perfil.instagram.replace("https://instagram.com/", "");
  const etiqueta = `Instagram de ${perfil.nombre || "este árbitro"}`;
  return `<a class="rpc-insta" href="${escHtml(perfil.instagram)}" target="_blank" rel="noopener"
      aria-label="${escHtml(etiqueta)}" title="${escHtml(etiqueta)}">
    <span class="rpc-insta-ico" aria-hidden="true">${ICONO_INSTAGRAM}</span>
    <span class="rpc-insta-user">@${escHtml(usuario)}</span>
  </a>`;
}

function experienciaHTML(perfil: PerfilPublico): string {
  const valor = String(perfil.experiencia ?? "").trim();
  if (!valor) return "";
  return `<p class="rpc-experiencia">
    <span class="rpc-experiencia-label">Exp.</span>
    <span class="rpc-experiencia-valor">${escHtml(valor)}</span>
  </p>`;
}

/** Emoji de movilidad según el valor de la hoja ("Auto", "Moto", ...). */
function emojiMovilidad(valor: string): string {
  const texto = valor
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
  if (/moto/.test(texto)) return "🏍️";
  if (/auto|camioneta|camion/.test(texto)) return "🚗";
  if (/publico|colectivo|omnibus|bus|subte|tren|combi/.test(texto)) return "🚌";
  if (/bicic|bike/.test(texto)) return "🚲";
  if (/a pie|caminando/.test(texto)) return "🚶";
  return "";
}

/** Fila de movilidad sin etiqueta: "🚗 Auto · 🏍️ Moto · 🚌 Transporte público". */
function movilidadHTML(perfil: PerfilPublico): string {
  if (perfil.movilidad.length === 0) return "";
  const partes = perfil.movilidad.map((valor) => {
    const emoji = emojiMovilidad(valor);
    return `${emoji ? `<span aria-hidden="true">${emoji}</span> ` : ""}${escHtml(valor)}`;
  });
  return `<p class="rpc-movilidad">${partes.join(" · ")}</p>`;
}

/** Encabezado horizontal: foto a la izquierda, identidad a la derecha. */
function portadaPropuestaHTML(perfil: PerfilPublico): string {
  const movilidad = movilidadHTML(perfil);
  const enlaces = [instagramHTML(perfil), experienciaHTML(perfil)].filter(Boolean).join("");

  return `<header class="rpc-portada">
    <div class="rpc-head">
      ${fotoHTML(perfil)}
      <div class="rpc-head-body">
        <div class="rpc-head-linea">
          <h2 class="rpc-nombre">${escHtml(perfil.nombre || "Árbitro")}</h2>
          ${ratingHTML(perfil.calificacion)}
        </div>
        ${metaHTML(perfil)}
        ${enlaces ? `<div class="rpc-head-fila">${enlaces}</div>` : ""}
      </div>
    </div>
    ${movilidad}
  </header>`;
}

function portadaHTML(perfil: PerfilPublico, variante: VarianteTarjeta): string {
  if (variante === "propuesta") return portadaPropuestaHTML(perfil);

  const visibles: Array<[string, string, string[]]> = [
    [ICONO_ZONA, "Zonas", perfil.zonas],
    [ICONO_BOTA, "Modalidades", perfil.modalidades],
    [ICONO_ETIQUETA, "Categorías", perfil.categorias],
    [ICONO_AUTO, "Movilidad", perfil.movilidad],
  ];

  const datos = visibles
    .map(([icono, etiqueta, valores]) => datoHTML(icono, etiqueta, valores))
    .filter(Boolean)
    .join("");

  return `<header class="rpc-portada">
    ${fotoHTML(perfil)}
    <h2 class="rpc-nombre">${escHtml(perfil.nombre || "Árbitro")}</h2>
    ${ratingHTML(perfil.calificacion)}
    ${metaHTML(perfil)}
    ${datos ? `<ul class="rpc-datos">${datos}</ul>` : ""}
    ${instagramHTML(perfil)}
  </header>`;
}

function tileHTML(etiqueta: string, conteo: Conteo | null): string {
  const valor = conteo ? escHtml(conteo.texto) : `<span class="rpc-tile--vacio">—</span>`;
  return `<div class="rpc-tile">
    <dt class="rpc-tile-label">${escHtml(etiqueta)}</dt>
    <dd class="rpc-tile-valor">${valor}</dd>
  </div>`;
}

function urgenciasHTML(perfil: PerfilPublico): string {
  const conteo = perfil.urgencias;
  if (!conteo || conteo.valor <= 0) return "";
  const una = conteo.valor === 1;
  return `<p class="rpc-historial-urgencias">
    <span aria-hidden="true">🚨</span>
    <span>${escHtml(conteo.texto)} ${una ? "urgencia cubierta" : "urgencias cubiertas"}</span>
  </p>`;
}

function historialHTML(perfil: PerfilPublico, conResumen: boolean): string {
  const tiles = [
    tileHTML("Jornadas", perfil.partidos),
    tileHTML("Asistencias", perfil.asistencias),
    tileHTML("Inasistencias", perfil.inasistencias),
    tileHTML("Canc. tarde", perfil.cancelaciones),
  ].join("");

  const resumen =
    conResumen &&
    [
      perfil.partidos ? `${escHtml(perfil.partidos.texto)} partidos` : "",
      perfil.asistencias ? `${escHtml(perfil.asistencias.texto)} asistencias` : "",
    ]
      .filter(Boolean)
      .join(" · ");

  return `<section class="rpc-bloque rpc-historial">
    <p class="eyebrow eyebrow--light">Historial FechaLista</p>
    <dl class="rpc-tiles">${tiles}</dl>
    ${urgenciasHTML(perfil)}
    ${resumen ? `<p class="rpc-historial-nota">${resumen}</p>` : ""}
  </section>`;
}

function bloqueHTML(titulo: string, cuerpo: string, clase = ""): string {
  if (!cuerpo) return "";
  const extra = clase ? ` ${clase}` : "";
  return `<section class="rpc-bloque${extra}">
    <p class="eyebrow rpc-eyebrow">${escHtml(titulo)}</p>
    ${cuerpo}
  </section>`;
}

/** Devuelve "" si el texto está vacío, para no renderizar secciones en blanco. */
function parrafoHTML(valor: string, largo = false): string {
  const limpio = String(valor ?? "").trim();
  if (!limpio) return "";
  return `<p class="rpc-texto${largo ? " rpc-texto--largo" : ""}">${escHtml(limpio)}</p>`;
}

function listaHTML(valores: string[]): string {
  if (valores.length === 0) return "";
  return `<ul class="rpc-lista">${valores
    .map((v) => `<li class="rpc-lista-item">${escHtml(v)}</li>`)
    .join("")}</ul>`;
}

function seccionDeTexto(titulo: string, valor: string, largo = false): string {
  const cuerpo = parrafoHTML(valor, largo);
  return cuerpo ? bloqueHTML(titulo, cuerpo) : "";
}

function resenaHTML(perfil: PerfilPublico): string {
  if (!perfil.ultimaResena) return "";
  return `<section class="rpc-bloque">
    <p class="eyebrow rpc-eyebrow">Última reseña</p>
    <figure class="rpc-resena">
      <blockquote class="rpc-resena-texto">“${escHtml(perfil.ultimaResena)}”</blockquote>
      <figcaption class="rpc-resena-fuente">Experiencia dentro de FechaLista</figcaption>
    </figure>
  </section>`;
}

/* ------------------------------------------------------------------ */
/* Componente                                                           */
/* ------------------------------------------------------------------ */

export function htmlTarjetaPerfil(
  perfil: PerfilPublico,
  opciones: OpcionesTarjeta = {},
): string {
  const variante = opciones.variante ?? "admin";

  const secciones = [
    ...(variante === "propuesta" ? [] : [seccionDeTexto("Experiencia", perfil.experiencia)]),
    bloqueHTML("Formación", listaHTML(perfil.formacion)),
    seccionDeTexto("Experiencia", perfil.trayectoria, true),
    seccionDeTexto("Sobre mi", perfil.descripcion, true),
    resenaHTML(perfil),
  ].filter(Boolean);

  const tieneHistorial =
    perfil.partidos !== null ||
    perfil.asistencias !== null ||
    perfil.cancelaciones !== null ||
    perfil.inasistencias !== null;

  return `<article class="rpc rpc--${escHtml(variante)}" data-tarjeta-perfil>
    ${portadaHTML(perfil, variante)}
    ${tieneHistorial ? historialHTML(perfil, variante === "admin") : ""}
    ${secciones.join("")}
  </article>`;
}

/**
 * Conecta el fallback visual de la foto. El placeholder con iniciales ya
 * está siempre en el DOM detrás del <img>; esto solo oculta la imagen
 * cuando Google Drive no la puede servir.
 */
export function conectarFotosTarjeta(raiz: ParentNode): void {
  raiz.querySelectorAll<HTMLImageElement>("[data-rpc-foto]").forEach((img) => {
    img.addEventListener(
      "error",
      () => {
        img.hidden = true;
      },
      { once: true },
    );
  });
}
