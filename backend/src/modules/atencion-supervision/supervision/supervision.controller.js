import * as supervisionService from "./supervision.service.js";
import { responderError } from "../comun/atencion.utils.js";

const MENSAJE_ERROR = "Ocurrio un error al obtener los indicadores de supervision.";

export async function obtenerIndicadores(req, res) {
  try {
    const data = await supervisionService.obtenerIndicadores(req.auth);
    return res.status(200).json({ success: true, data });
  } catch (error) {
    return responderError(res, error, MENSAJE_ERROR);
  }
}