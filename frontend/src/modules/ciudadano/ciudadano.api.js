import { api } from "../../api/http";

// Listar solicitudes del ciudadano autenticado.
export async function listarSolicitudes(params = {}) {
  const respuesta = await api.get("/solicitudes", { params });
  return respuesta.data.data;
}

// Obtener el detalle de una solicitud (incluye requisitos, documentos e historial).
export async function obtenerSolicitud(idSolicitud) {
  const respuesta = await api.get(`/solicitudes/${idSolicitud}`);
  return respuesta.data.data;
}

// Registrar una nueva solicitud para el trámite seleccionado.
export async function crearSolicitud(payload) {
  const respuesta = await api.post("/solicitudes", payload);
  return respuesta.data.data;
}

// Subir o adjuntar un documento a una solicitud.
export async function subirDocumentoSolicitud(idSolicitud, formData) {
  const respuesta = await api.post(
    `/solicitudes/${idSolicitud}/documentos`,
    formData,
    {
      headers: {
        "Content-Type": "multipart/form-data",
      },
    }
  );
  return respuesta.data.data;
}