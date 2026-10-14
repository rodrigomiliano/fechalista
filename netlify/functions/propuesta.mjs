import { callAppsScript, AppsScriptError } from "./_lib/appsscript.mjs";
import { arbitrosDesdeRespuesta } from "./_lib/arbitros.mjs";
import {
  enmascararArbitros,
  secretoPropuestas,
  verificarToken,
  whatsappFechaLista,
} from "./_lib/propuestas.mjs";

const ACCION = "listar-arbitros";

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

  if (!secretoPropuestas()) {
    console.error("PROP_TOKEN_SECRET no está configurada en el entorno de la función.");
    return json(503, {
      ok: false,
      message: "La verificación de propuestas no está configurada.",
    });
  }

  const url = new URL(request.url);
  const token = (url.searchParams.get("token") || "").trim();
  if (!token) {
    return json(400, { ok: false, message: "Falta el código de la propuesta." });
  }

  const doc = verificarToken(token);
  if (!doc) {
    // Respuesta única para tokens inválidos o alterados: no revelamos si
    // la firma, la estructura o el contenido es lo que falló.
    return json(404, { ok: false, message: "Ese enlace no es válido." });
  }

  let data;
  try {
    // Solo pedimos los árbitros elegidos: Apps Script filtra en el origen y
    // evita transferir/normalizar toda la base en cada apertura del enlace.
    data = await callAppsScript(ACCION, { params: { ids: doc.a.join(",") } });
  } catch (err) {
    if (err instanceof AppsScriptError) {
      console.error("propuesta:", err.message, "status:", err.status);
      return json(err.status, { ok: false, message: err.message });
    }
    console.error("propuesta: error inesperado", err);
    return json(502, { ok: false, message: "No pudimos cargar los perfiles." });
  }

  const arbitros = arbitrosDesdeRespuesta(data);
  const porId = new Map(arbitros.map((a) => [a.id, a]));

  const elegidos = doc.a
    .map((id) => porId.get(id))
    .filter(Boolean);

  // Única frontera hacia el navegador: la máscara pública. Los datos de los
  // árbitros siempre se leen en vivo desde Google Sheets.
  const publicos = enmascararArbitros(elegidos);

  const digitos = whatsappFechaLista();

  return json(200, {
    ok: true,
    partido: doc.t,
    arbitros: publicos,
    whatsappUrl: digitos ? `https://wa.me/${digitos}` : null,
  });
}