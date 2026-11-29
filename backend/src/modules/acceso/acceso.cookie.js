export const NOMBRE_COOKIE_SESION = "sigc_session";

const ES_PRODUCCION = process.env.NODE_ENV === "production";

export const OPCIONES_COOKIE_SESION = Object.freeze({
  httpOnly: true,
  secure: ES_PRODUCCION,
  sameSite: ES_PRODUCCION ? "none" : "lax",
  path: "/",
});

// Obtener una cookie sin depender de cookie-parser.
// Se rechazan cookies duplicadas con el mismo nombre.
export function extraerTokenSesion(cabeceraCookie) {
  if (typeof cabeceraCookie !== "string") {
    return null;
  }

  const prefijo = `${NOMBRE_COOKIE_SESION}=`;

  const coincidencias = cabeceraCookie
    .split(";")
    .map((cookie) => cookie.trim())
    .filter((cookie) => cookie.startsWith(prefijo));

  if (coincidencias.length !== 1) {
    return null;
  }

  const token = coincidencias[0]
    .slice(prefijo.length)
    .trim();

  return token || null;
}