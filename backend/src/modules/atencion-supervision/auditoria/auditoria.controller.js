import * as auditoriaService from "./auditoria.service.js";
import { responderError } from "../comun/atencion.utils.js";

const MENSAJE_ERROR = "Ocurrio un error al consultar la auditoria.";

export async function listarAuditoria(req, res) {
  try {
    const data = await auditoriaService.consultarAuditoria(
      req.tokenSesion,
      req.query
    );

    return res.status(200).json({
      success: true,
      data,
    });
  } catch (error) {
    return responderError(res, error, MENSAJE_ERROR);
  }
}
