import { timingSafeEqual } from "node:crypto";

import { callAppsScript, AppsScriptError } from "./_lib/appsscript.mjs";
import {
  urlPropuesta,
  validarIds,
  validarYNormalizarPartido,
} from "./_lib/propuestas.mjs";

const CLAVE_ADMIN = "ADMIN_KEY";

const json = (status, body) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });

function coincide(a, b) {
  const bufA = Buffer.from(String(a), "utf8");
  const bufB = Buffer.from(String(b), "utf8");
  if (bufA.length !== bufB.length) {
    timingSafeEqual(bufA, bufA);
    return false;
  }
  return timingSafeEqual(bufA, bufB);
}

function claveEsperada() {
  return String(process.env[CLAVE_ADMIN] || "").trim();
}

function claveRecibida(request) {
  const header = request.headers.get("x-admin-key");
  if (header) return header.trim();
  const url = new URL(request.url);
  return (url.searchParams.get("clave") || "").trim();
}

export default async function handler(request) {
  if (request.method !== "POST") {
    return json(405, { ok: false, message: "Método no permitido." });
  }

  const esperada = claveEsperada();
  if (!esperada) {
    console.error(`${CLAVE_ADMIN} no está configurada en el entorno de la función.`);
    return json(503, {
      ok: false,
      message: `El panel no tiene clave de acceso configurada (${CLAVE_ADMIN}).`,
    });
  }

  if (!coincide(claveRecibida(request), esperada)) {
    return json(401, { ok: false, message: "Clave de acceso incorrecta." });
  }

  let cuerpo;
  try {
    cuerpo = await request.json();
  } catch {
    return json(400, { ok: false, message: "El cuerpo de la petición no es JSON válido." });
  }

  const { partido, error: errorPartido } = validarYNormalizarPartido(cuerpo && cuerpo.partido);
  if (errorPartido) {
    return json(400, { ok: false, message: errorPartido });
  }

  const { ids, error: errorIds } = validarIds(cuerpo && cuerpo.ids);
  if (errorIds) {
    return json(400, { ok: false, message: errorIds });
  }

  try {
    // La propuesta se persiste en la solapa PROPUESTAS; Apps Script genera
    // el código corto que identifica el enlace.
    const data = await callAppsScript("guardar-propuesta", {
      metodo: "POST",
      body: { accion: "guardar-propuesta", partido, ids },
    });

    const codigo = String((data && data.codigo) || "").trim();
    if (!codigo) {
      throw new Error("La fuente de datos no devolvió el código de la propuesta.");
    }
    return json(200, { ok: true, url: urlPropuesta(codigo) });
  } catch (err) {
    if (err instanceof AppsScriptError) {
      console.error("admin-propuestas:", err.message, "status:", err.status);
      return json(err.status, { ok: false, message: err.message });
    }
    console.error("admin-propuestas: no se pudo guardar la propuesta", err);
    return json(500, { ok: false, message: "No pudimos generar la propuesta." });
  }
}