const ALLOWED_MIMES = ["image/jpeg", "image/png", "image/webp"];
const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

const json = (status, body) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });

export default async function handler(request) {
  if (request.method !== "POST") {
    return json(405, { ok: false, message: "Método no permitido" });
  }

  let payload;
  try {
    payload = await request.json();
  } catch {
    return json(400, { ok: false, message: "Solicitud inválida" });
  }

  if ((payload.honeypot || "").trim() !== "" || !payload.data) {
    console.error("Registro rechazado. honeypot:", JSON.stringify(payload.honeypot), "| has data:", !!payload.data);
    return json(200, { ok: false, message: "Solicitud inválida" });
  }

  if (payload.foto) {
    const foto = payload.foto;
    if (!foto.base64 || !ALLOWED_MIMES.includes(foto.mime)) {
      return json(400, { ok: false, message: "La foto debe ser JPG, PNG o WEBP." });
    }
    const paddingEnd = foto.base64.endsWith("==") ? 2 : foto.base64.endsWith("=") ? 1 : 0;
    const approxBytes = Math.floor((foto.base64.length * 3) / 4) - paddingEnd;
    if (approxBytes > MAX_PHOTO_BYTES) {
      return json(400, { ok: false, message: "La foto supera los 5 MB." });
    }
  }

  let scriptUrl;
  try {
    scriptUrl = new URL(process.env.APPS_SCRIPT_URL);
    scriptUrl.searchParams.set("token", process.env.APPS_SCRIPT_TOKEN || "");
  } catch {
    return json(500, { ok: false, message: "El formulario aún no está conectado." });
  }

  let resp;
  try {
    resp = await fetch(scriptUrl.toString(), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
  } catch {
    return json(503, { ok: false, message: "No pudimos registrar tu perfil. Intentalo de nuevo." });
  }

  const text = await resp.text();
  let result;
  try {
    result = JSON.parse(text);
  } catch {
    console.error("GAS non-JSON. Status:", resp.status, "Preview:", text.slice(0, 500));
    result = { ok: false, message: "Error de comunicación. Intentalo de nuevo." };
  }

  return json(200, result);
}