import * as supervisionService from "./supervision.service.js";
import { responderError } from "../comun/atencion.utils.js";

const MENSAJE_ERROR = "Ocurrio un error al obtener los indicadores de supervision.";
const MENSAJE_ERROR_REPORTE =
  "Ocurrio un error al generar el reporte de gestion.";

export async function obtenerIndicadores(req, res) {
  try {
    const data = await supervisionService.obtenerIndicadores(req.auth);
    return res.status(200).json({ success: true, data });
  } catch (error) {
    return responderError(res, error, MENSAJE_ERROR);
  }
}

export async function obtenerReporteGestion(req, res) {
  try {
    const data = await supervisionService.obtenerReporteGestion(
      req.auth,
      req.query
    );
    return res.status(200).json({ success: true, data });
  } catch (error) {
    return responderError(res, error, MENSAJE_ERROR_REPORTE);
  }
}