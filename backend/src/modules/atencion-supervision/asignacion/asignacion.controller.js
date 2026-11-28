import * as asignacionService from "./asignacion.service.js";
import { responderError } from "../comun/atencion.utils.js";

const MENSAJE_ERROR = "Ocurrio un error al gestionar la asignacion.";

// GET: funcionarios que el supervisor puede elegir.
export async function listarFuncionariosAsignables(req, res) {
  try {
    const data = await asignacionService.listarFuncionariosAsignables(
      req.tokenSesion
    );

    return res.status(200).json({ success: true, data });
  } catch (error) {
    return responderError(res, error, MENSAJE_ERROR);
  }
}

// POST: asignar o reasignar manualmente una solicitud.
export async function asignarSolicitud(req, res) {
  try {
    const data = await asignacionService.asignarSolicitud(
      req.tokenSesion,
      req.params.idSolicitud,
      req.body
    );

    return res.status(201).json({ success: true, data });
  } catch (error) {
    return responderError(res, error, MENSAJE_ERROR);
  }
}
