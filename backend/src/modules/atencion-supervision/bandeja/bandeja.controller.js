import * as bandejaService from "./bandeja.service.js";

function responderError(res, error) {
  const statusCode = error.statusCode || 500;

  if (statusCode >= 500) {
    console.error("Error en la bandeja de solicitudes:", error.message);
  }

  return res.status(statusCode).json({
    success: false,
    message:
      statusCode >= 500
        ? "Ocurrio un error al consultar las solicitudes."
        : error.message,
  });
}

// GET: listar solicitudes visibles para el contexto activo.
export async function listarSolicitudes(req, res) {
  try {
    const data = await bandejaService.listarSolicitudes(req.auth, {
      estado: req.query.estado,
      vencidas: req.query.vencidas,
      limite: req.query.limite,
      desplazamiento: req.query.desplazamiento,
    });

    return res.status(200).json({ success: true, data });
  } catch (error) {
    return responderError(res, error);
  }
}
