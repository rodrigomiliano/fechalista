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
// TODO: cuando ARBITRA publique su sitio web, reemplazar este valor por la URL oficial.
// Mientras tanto, el botón abre un WhatsApp de FechaLista con la consulta.
export const ARBITRA_URL = wa(
  "Hola, FechaLista. Quiero información sobre ARBITRA, la escuela de árbitros, y el código de descuento.",
);

export const CONTACTO = {
  whatsapp: "https://wa.me/5491167390317",
  instagram: "https://instagram.com/fecha.lista",
  email: "fechalistaapp@gmail.com",
};