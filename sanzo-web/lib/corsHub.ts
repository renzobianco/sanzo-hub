// CORS para las rutas que llama el Hub (sanzo-hub.vercel.app, sus vistas previas y localhost).
const HUB = "https://sanzo-hub.vercel.app";

export function corsHub(req: Request, metodos = "GET, POST, OPTIONS") {
  const origen = req.headers.get("origin") || "";
  const ok = origen === HUB || /^https:\/\/sanzo-hub-[a-z0-9-]+\.vercel\.app$/.test(origen) || /^http:\/\/localhost:\d+$/.test(origen);
  return {
    "Access-Control-Allow-Origin": ok ? origen : HUB,
    "Access-Control-Allow-Methods": metodos,
    "Access-Control-Allow-Headers": "Content-Type, x-sanzo-sesion",
    Vary: "Origin",
  };
}
