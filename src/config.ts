export const WHATSAPP_NUMBER = "5491167390317";

const wa = (message: string) =>
  `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;

export const WA_ORGANIZADOR = wa(
  "Hola, FechaLista. Necesito un árbitro para un partido.",
);

export const WA_REEMPLAZO = wa(
  "Hola, FechaLista. Se me cayó el árbitro y necesito un reemplazo urgente.",
);

export const WA_ARBITRO = wa(
  "Hola, FechaLista. Quiero sumarme a la red como árbitro.",
);

// Escuela de árbitros ARBITRA.
export const ARBITRA_URL = "https://arbitra.ar/";

export const WA_ARBITRA_DESCUENTO = wa(
  "Hola, FechaLista. Quiero inscribirme en ARBITRA y pedir el código de descuento exclusivo.",
);

export const CONTACTO = {
  whatsapp: "https://wa.me/5491167390317",
  instagram: "https://instagram.com/fecha.lista",
  email: "fechalistaapp@gmail.com",
};