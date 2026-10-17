export class AppsScriptError extends Error {
  constructor(message, status) {
    super(message);
    this.name = "AppsScriptError";
    this.status = status;
  }
}

// Apps Script sufre cold starts de varios segundos. Damos un tiempo por
// intento corto y un presupuesto total (por debajo del límite de la función
// de Netlify) para poder reintentar sin pasarnos del límite.
const TIMEOUT_POR_INTENTO_MS = 5500;
const PRESUPUESTO_TOTAL_MS = 9500;
const REINTENTOS_DEFAULT = 1;

function numeroEnv(nombre, porDefecto) {
  const raw = Number(process.env[nombre]);
  return Number.isFinite(raw) && raw > 0 ? raw : porDefecto;
}

export function buildAppsScriptUrl(accion, params) {
  const raw = process.env.APPS_SCRIPT_URL;
  let url;
  try {
    url = new URL(String(raw || ""));
  } catch {
    throw new AppsScriptError("El panel todavía no está conectado a la fuente de datos.", 500);
  }
  if (!raw) {
    throw new AppsScriptError("El panel todavía no está conectado a la fuente de datos.", 500);
  }
  url.searchParams.set("token", process.env.APPS_SCRIPT_TOKEN || "");
  if (accion) url.searchParams.set("accion", accion);
  if (params) {
    for (const [clave, valor] of Object.entries(params)) {
      if (valor === undefined || valor === null || valor === "") continue;
      url.searchParams.set(clave, String(valor));
    }
  }
  return url;
}

async function pedirUnaVez(url, metodo, timeoutMs, body) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      method: metodo,
      headers: { "Content-Type": "application/json" },
      redirect: "follow",
      body:
        body == null
          ? undefined
          : typeof body === "string"
            ? body
            : JSON.stringify(body),
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}

export async function callAppsScript(accion, { metodo = "GET", params, body, timeoutMs, reintentos } = {}) {
  const url = buildAppsScriptUrl(accion, params).toString();
  const timeout = timeoutMs ?? numeroEnv("APPS_SCRIPT_TIMEOUT_MS", TIMEOUT_POR_INTENTO_MS);
  const presupuesto = numeroEnv("APPS_SCRIPT_PRESUPUESTO_MS", PRESUPUESTO_TOTAL_MS);
  const maxIntentos = (reintentos ?? REINTENTOS_DEFAULT) + 1;

  const inicio = Date.now();
  let ultimoError;

  for (let intento = 0; intento < maxIntentos; intento++) {
    const restante = presupuesto - (Date.now() - inicio);
    if (intento > 0 && restante <= 0) break;

    let resp;
    try {
      const intentoTimeout = Math.min(timeout, restante > 0 ? restante : timeout);
      resp = await pedirUnaVez(url, metodo, intentoTimeout, body);
    } catch (err) {
      if (err && err.name === "AbortError") {
        ultimoError = new AppsScriptError(
          "La fuente de datos tardó demasiado en responder. Intentá de nuevo.",
          504,
        );
      } else {
        ultimoError = new AppsScriptError(
          "No pudimos comunicarnos con la fuente de datos. Intentá de nuevo.",
          503,
        );
      }
      continue;
    }

    const text = await resp.text();

    let data;
    try {
      data = JSON.parse(text);
    } catch {
      console.error("AppsScript non-JSON. Status:", resp.status, "Preview:", text.slice(0, 300));
      ultimoError = new AppsScriptError(
        "La fuente de datos devolvió una respuesta inesperada.",
        502,
      );
      continue;
    }

    if (!resp.ok || !data || data.ok !== true) {
      // Respuesta JSON válida pero con error de negocio (token, validación):
      // es definitiva, reintentar no cambia el resultado.
      const mensaje =
        data && typeof data.message === "string" && data.message
          ? data.message
          : "La fuente de datos rechazó la consulta.";
      throw new AppsScriptError(mensaje, 502);
    }

    return data;
  }

  throw (
    ultimoError ||
    new AppsScriptError("No pudimos comunicarnos con la fuente de datos. Intentá de nuevo.", 503)
  );
}
