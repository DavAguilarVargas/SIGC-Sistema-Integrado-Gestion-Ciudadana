import * as service from './solicitudes.service.js';

function responderError(res, error) {
  const status = error.statusCode || 500;
  if (status >= 500) console.error('Error en solicitudes:', error.message);
  return res.status(status).json({ success: false, message: status >= 500 ? 'No fue posible procesar la solicitud.' : error.message });
}

export async function crear(req, res) {
  try {
    const data = await service.crearSolicitud(req.auth.id_usuario, req.body);
    return res.status(201).json({ success: true, message: 'Solicitud registrada correctamente.', data });
  } catch (e) { return responderError(res, e); }
}
export async function listar(req, res) {
  try {
    const data = await service.listarSolicitudes(req.auth.id_usuario, req.query);
    return res.status(200).json({ success: true, data });
  } catch (e) { return responderError(res, e); }
}
export async function obtener(req, res) {
  try {
    const data = await service.obtenerSolicitud(req.auth.id_usuario, req.params.idSolicitud);
    if (!data) return res.status(404).json({ success: false, message: 'Solicitud no encontrada.' });
    return res.status(200).json({ success: true, data });
  } catch (e) { return responderError(res, e); }
}


export async function prepararSubida(req, res) {
  try {
    const data = await service.prepararSubidaDocumento(req.auth.id_usuario, req.params.idSolicitud, req.body);
    return res.status(201).json({ success: true, data });
  } catch (e) { return responderError(res, e); }
}
export async function confirmarSubida(req, res) {
  try {
    const data = await service.confirmarSubidaDocumento(req.auth.id_usuario, req.params.idSolicitud, req.body);
    return res.status(201).json({ success: true, message: 'Documento registrado correctamente.', data });
  } catch (e) { return responderError(res, e); }
}
export async function urlDocumento(req, res) {
  try {
    const data = await service.obtenerUrlDocumento(req.auth.id_usuario, req.params.idSolicitud, req.params.idDocumento);
    return res.status(200).json({ success: true, data });
  } catch (e) { return responderError(res, e); }
}
export async function subsanar(req, res) {
  try {
    const data = await service.subsanarSolicitud(
      req.auth.id_usuario,
      req.params.idSolicitud,
      req.body
    );
    return res.status(200).json({
      success: true,
      message: "Subsanación enviada correctamente para nueva revisión.",
      data,
    });
  } catch (e) {
    return responderError(res, e);
  }
}

export async function cancelar(req, res) {
  try {
    const data = await service.cancelarSolicitud(
      req.auth.id_usuario,
      req.params.idSolicitud,
      req.body
    );
    return res.status(200).json({
      success: true,
      message: "La solicitud fue cancelada correctamente.",
      data,
    });
  } catch (e) {
    return responderError(res, e);
  }
}