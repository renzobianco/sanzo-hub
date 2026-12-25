import { sitio } from "./products";

// -----------------------------------------------------------------------------
// Los mails que le llegan al cliente (Santi, 2026-12-24). Cada marca sale de su cuenta y con su estilo.
// La cuenta y la contraseña de aplicación van en Vercel, nunca acá: ver README, "Variables de entorno".
// -----------------------------------------------------------------------------
export type MarcaMail = "pets" | "grabados";
export type TipoMail = "pago" | "retiro" | "envio";

interface Textos {
  arriba: string;
  titulo: string;
  mensaje: string;
  foto: string;
  alt: string;
}

export const mails: Record<MarcaMail, {
  /** Cómo figura quien lo manda. */
  remitente: string;
  logo: string;
  instagram: string;
  /** La página de esa marca. */
  tienda: string;
  despedida: string;
  colores: { fondo: string; hoja: string; caja: string; tinta: string; suave: string; acento: string; boton: string; enBoton: string; linea: string };
  tipos: Record<TipoMail, Textos>;
}> = {
  pets: {
    remitente: "sanzo pets",
    logo: "/mail/logo-pets.png",
    instagram: sitio.redes.instagram,
    tienda: "/mascotas",
    despedida: "Gracias por elegir sanzo para sus paseos.",
    colores: { fondo: "#E9DFD0", hoja: "#F8F2EA", caja: "#EFE5D8", tinta: "#251D16", suave: "#6B5D50", acento: "#946037", boton: "#251D16", enBoton: "#F8F2EA", linea: "#E0D3C1" },
    tipos: {
      pago: { arriba: "Pago aprobado", titulo: "Ya casi sale a pasear", mensaje: "recibimos tu pago. Ya estamos preparando tu pedido con cuidado.", foto: "/mail/pets-pago.jpg", alt: "Un salchicha con moño de sanzo" },
      retiro: { arriba: "Pedido recibido", titulo: "Te estamos esperando", mensaje: "recibimos tu pedido y ya lo estamos preparando. Lo pagás en efectivo cuando lo retirás.", foto: "/mail/pets-retiro.jpg", alt: "Un gato con bandana de sanzo" },
      envio: { arriba: "En camino", titulo: "Tu pedido ya salió", mensaje: "ya dejamos tu pedido en Correo Argentino{destino}.", foto: "/mail/pets-envio.jpg", alt: "Un caniche con gorra de sanzo" },
    },
  },
  grabados: {
    remitente: "sanzo grabados",
    logo: "/mail/logo-grabados.png",
    instagram: sitio.redes.instagramGrabados,
    tienda: "/grabados",
    despedida: "Gracias por dejarnos grabar algo tuyo.",
    colores: { fondo: "#D9D7D3", hoja: "#F4F2EE", caja: "#E8E5E0", tinta: "#23211F", suave: "#66615B", acento: "#6E655B", boton: "#23211F", enBoton: "#F4F2EE", linea: "#D8D4CD" },
    tipos: {
      pago: { arriba: "Pago aprobado", titulo: "Ya empezamos con tu grabado", mensaje: "recibimos tu pago. Estamos preparando tu pieza para grabarla.", foto: "/mail/grabados-pago.jpg", alt: "Un mate con el nombre grabado en el aro" },
      retiro: { arriba: "Pedido recibido", titulo: "Ya empezamos con tu grabado", mensaje: "recibimos tu pedido y ya lo estamos preparando. Lo pagás en efectivo cuando lo retirás.", foto: "/mail/grabados-retiro.jpg", alt: "Un termo grabado" },
      envio: { arriba: "En camino", titulo: "Tu grabado ya salió", mensaje: "ya dejamos tu pedido en Correo Argentino{destino}.", foto: "/mail/grabados-envio.jpg", alt: "Un mate de metal grabado" },
    },
  },
};

export const textosMail = {
  pasos: { envio: ["Recibido", "Preparándolo", "En camino"], retiro: ["Recibido", "Preparándolo", "Lo retirás"] },
  pedido: "Pedido",
  lleva: "Lo que pediste",
  entrega: "Cómo te llega",
  retiro: "Dónde lo retirás",
  codigo: "Tu código de seguimiento",
  seguir: "Seguir mi envío",
  ayudaCorreo: 'En la página del Correo elegí "Origen Nacional - Destino Nacional" y pegá el código.',
  dudas: "¿Alguna duda?",
  dudasTexto: "Respondé este mail o escribinos. Te contestamos nosotros.",
  whatsapp: "Escribir por WhatsApp",
};
