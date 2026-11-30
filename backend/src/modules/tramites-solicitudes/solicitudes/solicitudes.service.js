import * as repo from './solicitudes.repository.js';
import { randomUUID } from 'node:crypto';
import { crearUrlSubida, existeObjeto, crearUrlDescarga, eliminarObjeto } from './solicitudes.storage.js';

function errorValidacion(message) { const e = new Error(message); e.statusCode = 400; return e; }
function validarId(value, label) {
  const id = Number(value);
  if (!Number.isSafeInteger(id) || id <= 0) throw errorValidacion(`${label} debe ser un entero positivo.`);
  return id;
}

export async function crearSolicitud(idUsuario, payload = {}) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) throw errorValidacion('El cuerpo de la solicitud no es válido.');
  const idTramite = validarId(payload.id_tramite, 'El ID del trámite');
  const observacion = payload.observacion == null ? null : String(payload.observacion).trim();
  if (observacion && observacion.length > 2000) throw errorValidacion('La observación no puede superar 2000 caracteres.');
  return repo.crearSolicitud({ idUsuario, idTramite, observacion: observacion || null });
}

export async function listarSolicitudes(idUsuario, filtros = {}) {
  const estado = filtros.estado == null || filtros.estado === '' ? null : String(filtros.estado).trim().toUpperCase();
  const estados = ['REGISTRADA','EN_REVISION','OBSERVADA','EN_CORRECCION','APROBADA','PENDIENTE_PAGO','EN_EMISION','RECHAZADA','FINALIZADA','CANCELADA'];
  if (estado && !estados.includes(estado)) throw errorValidacion('El estado solicitado no es válido.');
  return repo.listarSolicitudesCiudadano(idUsuario, { estado });
}



const TIPOS_ARCHIVO = new Map([
  ['application/pdf', 'pdf'],
  ['image/jpeg', 'jpg'],
  ['image/png', 'png'],
]);
const MAX_BYTES = 5 * 1024 * 1024;
const MIME_POR_EXTENSION = { pdf: 'application/pdf', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png' };

function nombreSeguro(nombre) {
  return String(nombre || 'documento').normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9._-]/g, '_').slice(-120) || 'documento';
}

export async function prepararSubidaDocumento(idUsuario, idSolicitud, metadata = {}) {
  const solicitudId = validarId(idSolicitud, 'El ID de solicitud');
  const solicitud = await repo.verificarSolicitudCiudadano(idUsuario, solicitudId);
  if (!solicitud) { const e = new Error('Solicitud no encontrada.'); e.statusCode = 404; throw e; }
  const nombre = nombreSeguro(metadata.nombre_archivo);
  const extensionArchivo = nombre.toLowerCase().split('.').pop();
  const mime = String(metadata.content_type || MIME_POR_EXTENSION[extensionArchivo] || '').toLowerCase();
  const extension = TIPOS_ARCHIVO.get(mime);
  if (!extension || !['jpg', 'jpeg', 'png', 'pdf'].includes(extensionArchivo) ||
      (extension === 'jpg' && !['jpg', 'jpeg'].includes(extensionArchivo)) ||
      extension !== 'jpg' && !nombre.toLowerCase().endsWith(`.${extension}`)) {
    throw errorValidacion('Solo se permiten archivos PDF, JPG o PNG con su tipo MIME correspondiente.');
  }
  const tamano = Number(metadata.tamano);
  if (!Number.isSafeInteger(tamano) || tamano <= 0 || tamano > MAX_BYTES) {
    throw errorValidacion('El archivo debe tener un tamaño mayor a cero y no superar 5 MB.');
  }
  const idRequisito = metadata.id_requisito == null || metadata.id_requisito === ''
    ? null : validarId(metadata.id_requisito, 'El ID del requisito');
  if (!(await repo.verificarRequisitoDelTramite(solicitud.id_tramite, idRequisito))) {
    throw errorValidacion('El requisito no pertenece al trámite seleccionado.');
  }
  const path = `solicitudes/${solicitudId}/${randomUUID()}-${nombre}`;
  const signed = await crearUrlSubida(path, mime);
  return { uploadUrl: signed.signedUrl, path };
}

export async function confirmarSubidaDocumento(idUsuario, idSolicitud, metadata = {}) {
  const solicitudId = validarId(idSolicitud, 'El ID de solicitud');
  const solicitud = await repo.verificarSolicitudCiudadano(idUsuario, solicitudId);
  if (!solicitud) { const e = new Error('Solicitud no encontrada.'); e.statusCode = 404; throw e; }
  const path = String(metadata.path || '');
  if (!path.startsWith(`solicitudes/${solicitudId}/`) || path.includes('..')) {
    throw errorValidacion('La ruta del documento no es válida.');
  }
  if (!(await existeObjeto(path))) {
    const e = new Error('El archivo todavía no se encuentra en el almacenamiento.'); e.statusCode = 409; throw e;
  }
  const idRequisito = metadata.id_requisito == null || metadata.id_requisito === ''
    ? null : validarId(metadata.id_requisito, 'El ID del requisito');
  if (!(await repo.verificarRequisitoDelTramite(solicitud.id_tramite, idRequisito))) {
    await eliminarObjeto(path);
    throw errorValidacion('El requisito no pertenece al trámite seleccionado.');
  }
  try {
    return await repo.registrarDocumento({
      idSolicitud: solicitudId,
      idRequisito,
      nombreArchivo: nombreSeguro(metadata.nombre_archivo),
      rutaArchivo: path,
    });
  } catch (error) {
    await eliminarObjeto(path);
    throw error;
  }
}

export async function obtenerUrlDocumento(idUsuario, idSolicitud, idDocumento) {
  const solicitudId = validarId(idSolicitud, 'El ID de solicitud');
  const documentoId = validarId(idDocumento, 'El ID del documento');
  const documento = await repo.obtenerRutaDocumentoCiudadano(idUsuario, solicitudId, documentoId);
  if (!documento) { const e = new Error('Documento no encontrado.'); e.statusCode = 404; throw e; }
  return { url: await crearUrlDescarga(documento.ruta_archivo), nombre_archivo: documento.nombre_archivo };
}

export async function obtenerSolicitud(idUsuario, id) {
  const solicitud = await repo.obtenerSolicitudCiudadano(idUsuario, validarId(id, 'El ID de solicitud'));
  if (!solicitud) return null;
  solicitud.documentos = await Promise.all(solicitud.documentos.map(async (doc) => {
    try { return { ...doc, url_descarga: await crearUrlDescarga((await repo.obtenerRutaDocumentoCiudadano(idUsuario, id, doc.id_documento))?.ruta_archivo) }; }
    catch { return { ...doc, url_descarga: null }; }
  }));
  return solicitud;
}
export async function subsanarSolicitud(idUsuario, idSolicitud, payload = {}) {
  const solicitudId = validarId(idSolicitud, "El ID de solicitud");
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw errorValidacion("El cuerpo de la solicitud no es válido.");
  }
  const observacion = String(payload.observacion || "").trim();
  if (observacion.length < 10) {
    throw errorValidacion(
      "Describe las correcciones realizadas (mínimo 10 caracteres)."
    );
  }
  if (observacion.length > 1000) {
    throw errorValidacion(
      "La descripción de subsanación no puede superar 1000 caracteres."
    );
  }

  return repo.subsanarSolicitudCiudadano({
    idUsuario,
    idSolicitud: solicitudId,
    observacion,
  });
}

export async function cancelarSolicitud(idUsuario, idSolicitud, payload = {}) {
  const solicitudId = validarId(idSolicitud, "El ID de solicitud");
  if (payload && (typeof payload !== "object" || Array.isArray(payload))) {
    throw errorValidacion("El cuerpo de la solicitud no es válido.");
  }
  const motivo = String(payload?.motivo || "").trim();
  if (motivo.length < 10) {
    throw errorValidacion(
      "Indica el motivo de la cancelación (mínimo 10 caracteres)."
    );
  }
  if (motivo.length > 1000) {
    throw errorValidacion(
      "El motivo de cancelación no puede superar 1000 caracteres."
    );
  }

  return repo.cancelarSolicitudCiudadano({
    idUsuario,
    idSolicitud: solicitudId,
    motivo,
  });
}