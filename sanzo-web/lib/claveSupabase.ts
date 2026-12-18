// La clave con la que el servidor de la web entra a la base. La secreta sigue entrando cuando la base se cierre al
// público; la anterior queda de respaldo por si falta. Solo para código de servidor.
export const claveSupabase = () => (process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_ANON_KEY || "").trim();
