import type { RefereeDatosPublicos } from "../arbitros/perfil";

/**
 * Datos de un partido tal como entran al token firmado de /propuesta/:token.
 * `urgencia` es booleano; los campos de texto ya llegan recortados y
 * normalizados por la función de creación.
 */
export interface PartidoInfo {
  torneo: string;
  fecha: string;
  hora: string;
  zona: string;
  lugar: string;
  modalidad: string;
  categoria: string;
  cantidad: string;
  duracion: string;
  honorario: string;
  urgencia: boolean;
  observaciones: string;
}

/** Respuesta de la API pública `/api/propuesta`. */
export interface RespuestaPropuestaPublica {
  ok: true;
  partido: PartidoInfo;
  arbitros: RefereeDatosPublicos[];
  whatsappUrl: string | null;
}

/** Respuesta de creación desde /admin (`/api/admin-propuestas`). */
export interface RespuestaCrearPropuesta {
  ok: true;
  url: string;
}

export interface RespuestaError {
  ok: false;
  message: string;
}