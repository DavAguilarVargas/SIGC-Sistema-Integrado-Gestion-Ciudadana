import { api } from "../../api/http";

// Iniciar sesion.
export async function iniciarSesion(credenciales) {
  const respuesta = await api.post(
    "/acceso/login",
    credenciales
  );

  return respuesta.data.data;
}

// Recuperar la sesion y sus contextos disponibles.
export async function consultarSesion() {
  const respuesta = await api.get("/acceso/sesion");

  return respuesta.data.data;
}

// Seleccionar un contexto autorizado.
export async function seleccionarContexto(idUsuarioRol) {
  const respuesta = await api.post(
    "/acceso/contexto",
    { idUsuarioRol }
  );

  return respuesta.data.data;
}

// Cerrar la sesion actual.
export async function cerrarSesion() {
  const respuesta = await api.post("/acceso/logout");

  return respuesta.data;
}