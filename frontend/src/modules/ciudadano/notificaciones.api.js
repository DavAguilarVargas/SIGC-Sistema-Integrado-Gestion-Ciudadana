import { api } from "../../api/http";

// Lista las notificaciones del usuario autenticado y su total sin leer.
export async function listarNotificaciones(params = {}) {
  const respuesta = await api.get("/notificaciones", { params });
  return respuesta.data.data;
}

export async function marcarNotificacionLeida(idNotificacion) {
  const respuesta = await api.post(`/notificaciones/${idNotificacion}/leida`);
  return respuesta.data.data;
}

export async function marcarTodasLeidas() {
  const respuesta = await api.post("/notificaciones/leidas");
  return respuesta.data.data;
}
