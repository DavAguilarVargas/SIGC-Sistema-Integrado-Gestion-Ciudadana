import * as gestionService from "./gestion.service.js";
import { responderError } from "../comun/atencion.utils.js";

const MENSAJE_ERROR = "Ocurrio un error al gestionar la solicitud.";

// POST: observar una solicitud y solicitar la correccion al ciudadano.
export async function observarSolicitud(req, res) {
  try {
    const data = await gestionService.observarSolicitud(
      req.auth,
      req.params.idSolicitud,
      req.body
    );

    return res.status(201).json({ success: true, data });
  } catch (error) {
    return responderError(res, error, MENSAJE_ERROR);
  }
}
