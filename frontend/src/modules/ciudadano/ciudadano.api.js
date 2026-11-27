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

// Subir un documento mediante URL firmada de Supabase Storage.
// El archivo se transmite directamente al bucket privado; el backend registra sus metadatos.
export async function subirDocumentoSolicitud(idSolicitud, formData) {
  const archivo = formData.get("archivo");
  const idRequisito = formData.get("id_requisito");
  if (!(archivo instanceof File)) throw new Error("No se seleccionó un archivo válido.");

  const extension = archivo.name.split(".").pop().toLowerCase();
  const mimePorExtension = { pdf: "application/pdf", jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png" };
  const contentType = archivo.type || mimePorExtension[extension] || "";
  const preparado = await api.post(`/solicitudes/${idSolicitud}/documentos/upload-url`, {
    nombre_archivo: archivo.name,
    content_type: contentType,
    tamano: archivo.size,
    id_requisito: idRequisito || null,
  });
  const { uploadUrl, path } = preparado.data.data;

  const subida = await fetch(uploadUrl, {
    method: "PUT",
    headers: { "Content-Type": contentType, "x-upsert": "false" },
    body: archivo,
  });
  if (!subida.ok) {
    const detalle = await subida.text().catch(() => "");
    throw new Error(detalle || `No se pudo subir ${archivo.name} al almacenamiento.`);
  }

  const confirmacion = await api.post(`/solicitudes/${idSolicitud}/documentos/confirmar`, {
    path,
    nombre_archivo: archivo.name,
    id_requisito: idRequisito || null,
  });
  return confirmacion.data.data;
}
