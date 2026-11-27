import * as pagosService from "./pagos.service.js";

function enviarError(res, error, mensajePorDefecto) {
  console.error("[PAGOS ERROR]:", error);
  const status = Number(error?.status || error?.statusCode) || 500;
  const message = error?.message || mensajePorDefecto;
  return res.status(status).json({
    success: false,
    message,
    code: error?.code || null,
    detail: error?.detail || null,
    hint: error?.hint || null,
  });
}

export async function listarOrdenes(req, res) {
  try {
    const auth = req.auth || req.user || {};
    const data = await pagosService.obtenerOrdenesCobro(auth, req.query);
    return res.status(200).json({ success: true, data });
  } catch (error) {
    return enviarError(res, error, "Error al consultar las órdenes de cobro.");
  }
}

export async function crearOrden(req, res) {
  try {
    const auth = req.auth || req.user || {};
    const data = await pagosService.generarOrdenCobro(auth, req.body);
    return res.status(201).json({ success: true, data });
  } catch (error) {
    return enviarError(res, error, "Error al emitir la orden de cobro.");
  }
}

export async function registrarPago(req, res) {
  try {
    const auth = req.auth || req.user || {};
    const data = await pagosService.procesarPago(
      auth,
      req.params.idOrden,
      req.body
    );
    return res.status(201).json({ success: true, data });
  } catch (error) {
    return enviarError(res, error, "Error al registrar el intento de pago.");
  }
}