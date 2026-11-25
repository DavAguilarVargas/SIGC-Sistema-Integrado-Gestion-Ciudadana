
import * as catalogoService from "./catalogo.service.js";

// Construir una respuesta de error sin exponer detalles internos.
function responderError(res, error) {
  const statusCode = error.statusCode || 500;

  if (statusCode >= 500) {
    console.error("Error en el controlador de catálogo:", error.message);
  }

  return res.status(statusCode).json({
    success: false,
    message:
      statusCode >= 500
        ? "Ocurrió un error al consultar el catálogo."
        : error.message,
  });
}

// GET: listar instituciones activas.
export async function listarInstituciones(req, res) {
  try {
    const instituciones = await catalogoService.listarInstituciones();

    return res.status(200).json({
      success: true,
      data: instituciones,
    });
  } catch (error) {
    return responderError(res, error);
  }
}

// GET: obtener una institución por ID.
export async function obtenerInstitucion(req, res) {
  try {
    const institucion = await catalogoService.obtenerInstitucion(
      req.params.idInstitucion
    );

    if (!institucion) {
      return res.status(404).json({
        success: false,
        message: "Institución no encontrada.",
      });
    }

    return res.status(200).json({
      success: true,
      data: institucion,
    });
  } catch (error) {
    return responderError(res, error);
  }
}

// GET: listar unidades de una institución.
export async function listarUnidadesPorInstitucion(req, res) {
  try {
    const unidades =
      await catalogoService.listarUnidadesPorInstitucion(
        req.params.idInstitucion
      );

    return res.status(200).json({
      success: true,
      data: unidades,
    });
  } catch (error) {
    return responderError(res, error);
  }
}

// GET: listar trámites con filtros opcionales.
export async function listarTramites(req, res) {
  try {
    const tramites = await catalogoService.listarTramites({
      idInstitucion: req.query.idInstitucion,
      busqueda: req.query.busqueda,
    });

    return res.status(200).json({
      success: true,
      data: tramites,
    });
  } catch (error) {
    return responderError(res, error);
  }
}

// GET: obtener el detalle de un trámite.
export async function obtenerTramite(req, res) {
  try {
    const tramite = await catalogoService.obtenerTramite(
      req.params.idTramite
    );

    if (!tramite) {
      return res.status(404).json({
        success: false,
        message: "Trámite no encontrado.",
      });
    }

    return res.status(200).json({
      success: true,
      data: tramite,
    });
  } catch (error) {
    return responderError(res, error);
  }
}
