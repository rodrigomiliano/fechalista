export type SeccionId =
  | "identidad"
  | "experiencia"
  | "modalidades"
  | "disponibilidad"
  | "condiciones"
  | "perfil"
  | "actividad"
  | "interno";

export type TipoCampo = "texto" | "lista" | "largo";

export interface Seccion {
  id: SeccionId;
  titulo: string;
}

export interface Campo {
  key: string;
  label: string;
  seccion: SeccionId;
  tipo: TipoCampo;
  privado: boolean;
}

export const SECCIONES = [
  { id: "identidad", titulo: "Identidad" },
  { id: "experiencia", titulo: "Experiencia" },
  { id: "modalidades", titulo: "Qué y dónde arbitrás" },
  { id: "disponibilidad", titulo: "Disponibilidad" },
  { id: "condiciones", titulo: "Condiciones" },
  { id: "perfil", titulo: "Sobre el árbitro" },
  { id: "actividad", titulo: "Actividad en FechaLista" },
  { id: "interno", titulo: "Interno" },
] as const satisfies readonly Seccion[];

export const CAMPOS = [
  { key: "id", label: "ID", seccion: "identidad", tipo: "texto", privado: false },
  { key: "estado", label: "Estado", seccion: "identidad", tipo: "texto", privado: false },
  { key: "fechaRegistro", label: "Fecha de registro", seccion: "identidad", tipo: "texto", privado: false },
  { key: "apellido", label: "Apellido(s)", seccion: "identidad", tipo: "texto", privado: false },
  { key: "nombre", label: "Nombre(s)", seccion: "identidad", tipo: "texto", privado: false },
  { key: "dni", label: "DNI", seccion: "identidad", tipo: "texto", privado: true },
  { key: "fechaNacimiento", label: "Fecha de nacimiento", seccion: "identidad", tipo: "texto", privado: true },
  { key: "whatsapp", label: "WhatsApp", seccion: "identidad", tipo: "texto", privado: true },
  { key: "email", label: "Email", seccion: "identidad", tipo: "texto", privado: true },
  { key: "instagram", label: "Instagram", seccion: "identidad", tipo: "texto", privado: false },

  { key: "experiencia", label: "¿Hace cuánto arbitrás?", seccion: "experiencia", tipo: "texto", privado: false },
  { key: "certificacion", label: "¿Tenés título o certificación de árbitro?", seccion: "experiencia", tipo: "texto", privado: false },
  { key: "certificacionCual", label: "¿Cuál es tu título o certificación?", seccion: "experiencia", tipo: "texto", privado: false },
  { key: "certificacionFormacion", label: "¿Dónde te formaste?", seccion: "experiencia", tipo: "texto", privado: false },
  { key: "torneos", label: "¿Con qué torneos, ligas o competencias trabajaste?", seccion: "experiencia", tipo: "largo", privado: false },
  { key: "partidosMes", label: "¿Cuántos partidos arbitrás aproximadamente por mes?", seccion: "experiencia", tipo: "texto", privado: false },

  { key: "modalidades", label: "¿Qué modalidades arbitrás?", seccion: "modalidades", tipo: "lista", privado: false },
  { key: "categorias", label: "¿Qué categorías arbitrás?", seccion: "modalidades", tipo: "lista", privado: false },
  { key: "zonas", label: "¿En qué zonas podés trabajar?", seccion: "modalidades", tipo: "lista", privado: false },
  { key: "transporte", label: "¿Cómo te movés normalmente?", seccion: "modalidades", tipo: "lista", privado: false },

  { key: "dias", label: "¿Qué días solés tener disponibilidad?", seccion: "disponibilidad", tipo: "lista", privado: false },
  { key: "horarios", label: "¿En qué horarios?", seccion: "disponibilidad", tipo: "lista", privado: false },
  { key: "urgencia", label: "¿Aceptás convocatorias con poca anticipación?", seccion: "disponibilidad", tipo: "texto", privado: false },
  { key: "anticipacion", label: "Anticipación mínima habitual", seccion: "disponibilidad", tipo: "texto", privado: false },

  { key: "indumentaria", label: "¿Contás con indumentaria adecuada para arbitrar?", seccion: "condiciones", tipo: "texto", privado: false },
  { key: "elementos", label: "¿Qué elementos de arbitraje tenés?", seccion: "condiciones", tipo: "lista", privado: false },
  { key: "honorarios", label: "¿Cuánto cobrás habitualmente por partido?", seccion: "condiciones", tipo: "texto", privado: false },
  { key: "adicional", label: "¿Aceptás un adicional por urgencia?", seccion: "condiciones", tipo: "texto", privado: false },
  { key: "adicionalMonto", label: "¿Qué adicional considerás razonable?", seccion: "condiciones", tipo: "texto", privado: false },
  { key: "urgentesFechalista", label: "¿Querés recibir convocatorias urgentes de FechaLista?", seccion: "condiciones", tipo: "texto", privado: false },

  { key: "descripcion", label: "Contanos brevemente sobre vos como árbitro", seccion: "perfil", tipo: "largo", privado: false },

  { key: "partidosFechaLista", label: "Partidos FechaLista", seccion: "actividad", tipo: "texto", privado: false },
  { key: "asistencias", label: "Asistencias", seccion: "actividad", tipo: "texto", privado: false },
  { key: "cancelaciones", label: "Cancelaciones", seccion: "actividad", tipo: "texto", privado: false },
  { key: "noAsistencias", label: "No asistencias", seccion: "actividad", tipo: "texto", privado: false },
  { key: "urgencias", label: "Urgencias", seccion: "actividad", tipo: "texto", privado: false },
  { key: "calificacion", label: "Calificación promedio", seccion: "actividad", tipo: "texto", privado: false },
  { key: "ultimoFeedback", label: "Último feedback", seccion: "actividad", tipo: "largo", privado: false },

  { key: "notasInternas", label: "Notas internas", seccion: "interno", tipo: "largo", privado: true },
] as const satisfies readonly Campo[];

export type CampoKey = (typeof CAMPOS)[number]["key"];

export const CLAVES_PRIVADAS: ReadonlySet<string> = new Set(
  CAMPOS.filter((campo) => campo.privado).map((campo) => campo.key),
);

export type Arbitro = {
  [K in CampoKey]: string;
} & {
  nombreYApellido: string;
  nombreCompleto: string;
  foto: string;
  fotoUrl: string;
  fotoDriveUrl: string;
  busqueda: string;
  zonasList: string[];
  modalidadesList: string[];
  categoriasList: string[];
  diasList: string[];
  horariosList: string[];
  elementosList: string[];
  transporteList: string[];
};

export interface RespuestaAdmin {
  ok: true;
  total: number;
  estados: string[];
  columnasNoMapeadas: string[];
  generadoEn: string;
  arbitros: Arbitro[];
}

export function valorDe(arbitro: Partial<Arbitro>, campo: Campo): string {
  return arbitro[campo.key as CampoKey] ?? "";
}

export function listaDe(arbitro: Partial<Arbitro>, campo: Campo): string[] {
  const sufijo = `${campo.key}List`;
  const lista = (arbitro as Record<string, unknown>)[sufijo];
  if (Array.isArray(lista)) return lista.map(String);
  return valorDe(arbitro, campo)
    .split(",")
    .map((parte) => parte.trim())
    .filter(Boolean);
}
