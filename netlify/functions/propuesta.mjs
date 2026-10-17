import { callAppsScript, AppsScriptError } from "./_lib/appsscript.mjs";
import { arbitrosDesdeRespuesta } from "./_lib/arbitros.mjs";
import {
  codigoValido,
  enmascararArbitros,
  whatsappFechaLista,
} from "./_lib/propuestas.mjs";

const ACCION = "leer-propuesta";

const json = (status, body) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      "X-Robots-Tag": "noindex, nofollow, noarchive",
    },
  });

export default async function handler(request) {
  if (request.method !== "GET" && request.method !== "HEAD") {
    return json(405, { ok: false, message: "Método no permitido." });
  }

  const url = new URL(request.url);
  const codigo = (url.searchParams.get("token") || "").trim();
  if (!codigo) {
    return json(400, { ok: false, message: "Falta el código de la propuesta." });
  }

  // Código corto generado por Apps Script. Si no tiene el formato esperado,
  // el enlace está cortado o mal armado: no consultamos la fuente de datos.
  if (!codigoValido(codigo)) {
    return json(404, { ok: false, message: "Ese enlace no es válido." });
  }

  let data;
  try {
    // Apps Script resuelve el código y devuelve en una sola llamada el
    // partido + los árbitros elegidos.
    data = await callAppsScript(ACCION, { params: { codigo } });
  } catch (err) {
    if (err instanceof AppsScriptError) {
      console.error("propuesta:", err.message, "status:", err.status);
      return json(err.status, { ok: false, message: err.message });
    }
    console.error("propuesta: error inesperado", err);
    return json(502, { ok: false, message: "No pudimos cargar los perfiles." });
  }

  if (!data || data.encontrada !== true) {
    return json(404, { ok: false, message: "Ese enlace no es válido." });
  }

  const arbitros = arbitrosDesdeRespuesta(data);
  const porId = new Map(arbitros.map((a) => [a.id, a]));
  const ids = Array.isArray(data.ids) ? data.ids : [];

  const elegidos = ids
    .map((id) => porId.get(id))
    .filter(Boolean);

  // Única frontera hacia el navegador: la máscara pública. Los datos de los
  // árbitros siempre se leen en vivo desde Google Sheets.
  const publicos = enmascararArbitros(elegidos);

  const partido =
    data.partido && typeof data.partido === "object" ? data.partido : {};

  const digitos = whatsappFechaLista();

  return json(200, {
    ok: true,
    partido,
    arbitros: publicos,
    whatsappUrl: digitos ? `https://wa.me/${digitos}` : null,
  });
}
