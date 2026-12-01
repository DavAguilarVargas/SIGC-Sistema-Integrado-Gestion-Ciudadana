import * as supervisionService from "./supervision.service.js";
import { responderError } from "../comun/atencion.utils.js";

const MENSAJE_ERROR = "Ocurrio un error al obtener los indicadores de supervision.";
const MENSAJE_ERROR_REPORTE =
  "Ocurrio un error al generar el reporte de gestion.";
const MENSAJE_ERROR_CONTROL =
  "Ocurrio un error al gestionar los controles de supervision.";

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

export async function listarControles(req, res) {
  try {
    const data = await supervisionService.listarControles(
      req.auth,
      req.query
    );
    return res.status(200).json({ success: true, data });
  } catch (error) {
    return responderError(res, error, MENSAJE_ERROR_CONTROL);
  }
}

export async function registrarControl(req, res) {
  try {
    const data = await supervisionService.registrarControl(
      req.auth,
      req.params.idSolicitud,
      req.body
    );
    return res.status(201).json({ success: true, data });
  } catch (error) {
    return responderError(res, error, MENSAJE_ERROR_CONTROL);
  }
}