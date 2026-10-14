import { timingSafeEqual } from "node:crypto";

import { callAppsScript, AppsScriptError } from "./_lib/appsscript.mjs";
import {
  arbitrosDesdeRespuesta,
  estadosDesdeArbitros,
  headersNoMapeados,
} from "./_lib/arbitros.mjs";

const ACCION = "listar-arbitros";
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
  if (request.method !== "GET" && request.method !== "HEAD") {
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

  let data;
  try {
    data = await callAppsScript(ACCION);
  } catch (err) {
    if (err instanceof AppsScriptError) {
      console.error("admin-arbitros:", err.message, "status:", err.status);
      return json(err.status, { ok: false, message: err.message });
    }
    console.error("admin-arbitros: error inesperado", err);
    return json(500, { ok: false, message: "No pudimos cargar los árbitros." });
  }

  const arbitros = arbitrosDesdeRespuesta(data);
  const estados = estadosDesdeArbitros(arbitros);
  const extras = headersNoMapeados(data.headers);

  if (extras.length > 0) {
    console.warn(
      "admin-arbitros: columnas de la hoja sin mapear en el panel:",
      JSON.stringify(extras),
    );
  }

  return json(200, {
    ok: true,
    total: arbitros.length,
    estados,
    columnasNoMapeadas: extras,
    generadoEn: new Date().toISOString(),
    arbitros,
  });
}
