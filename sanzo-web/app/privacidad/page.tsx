import { metadatos } from "@/lib/metadatos";


export const metadata = metadatos("Política de privacidad | Sanzo", "Qué datos guardamos cuando comprás o nos escribís, para qué los usamos y cómo pedir que los borremos.", "/privacidad");

const secciones: { titulo: string; texto: string[] }[] = [
  {
    titulo: "Quiénes somos",
    texto: ["Sanzo es un emprendimiento argentino de accesorios y chapitas para mascotas. Esta política cubre sanzo-web.vercel.app y las conversaciones que tenemos por WhatsApp, Instagram y Mercado Libre."],
  },
  {
    titulo: "Qué datos guardamos",
    texto: [
      "Cuando comprás: nombre y apellido, DNI, email, celular, dirección o sucursal de entrega, lo que pediste y lo que escribas para personalizarlo (por ejemplo el nombre de tu mascota o una foto).",
      "Si pedís una chapita con QR: el nombre de tu mascota, tus teléfonos y lo que quieras sumar. Los ve cualquiera que escanee la chapita; los cambiás desde tu link y, si nos lo pedís, los borramos.",
      "Cuando nos escribís por WhatsApp: tu número, tu nombre de perfil y el contenido de los mensajes y fotos que nos mandás.",
      "No guardamos los datos de tu tarjeta: el pago lo procesa Mercado Pago.",
    ],
  },
  {
    titulo: "Para qué los usamos",
    texto: [
      "Para preparar y enviar tu pedido, avisarte del pago y del seguimiento, responder tus consultas y cumplir con las obligaciones de facturación. No usamos tus datos para otra cosa ni los vendemos.",
      "Parte de las respuestas por WhatsApp las puede redactar un asistente automático; si no sabe qué contestar, no responde y lo vemos nosotros.",
    ],
  },
  {
    titulo: "Con quién los compartimos",
    texto: ["Solo con quienes hacen falta para cumplir tu pedido: Mercado Pago (pagos), Correo Argentino o el servicio de envío elegido (entrega), y los proveedores que alojan el sitio y guardan la información (Vercel, Supabase) y los mensajes (Meta, dueña de WhatsApp)."],
  },
  {
    titulo: "Cuánto tiempo los guardamos",
    texto: ["Mientras haga falta para el pedido y para lo que exige la ley (por ejemplo la facturación). Después los borramos o los anonimizamos."],
  },
  {
    titulo: "Tus derechos y cómo borrar tus datos",
    texto: [
      "Podés pedir ver, corregir o borrar tus datos cuando quieras. Escribinos por WhatsApp al 11 5969 4816 o por Instagram a @sanzo_pets, con tu nombre y el número de pedido, y los eliminamos (salvo lo que la ley nos obliga a conservar).",
      "La Agencia de Acceso a la Información Pública, órgano de control de la Ley 25.326, atiende las denuncias por incumplimiento de las normas de protección de datos personales.",
    ],
  },
];

export default function Privacidad() {
  return (
    <section className="bg-crema px-4 py-16 md:py-24">
      <div className="mx-auto max-w-2xl">
        <h1 className="titulo-seccion">Política de privacidad</h1>
        <p className="mt-3 text-[14px] font-light text-tinta/70">Última actualización: 17 de diciembre de 2026</p>
        {secciones.map((s) => (
          <div key={s.titulo} className="mt-9">
            <h2 className="text-[18px] font-medium text-tinta">{s.titulo}</h2>
            {s.texto.map((t) => (
              <p key={t.slice(0, 24)} className="mt-3 text-[16px] font-light leading-relaxed text-tinta/85">
                {t}
              </p>
            ))}
          </div>
        ))}
      </div>
    </section>
  );
}
