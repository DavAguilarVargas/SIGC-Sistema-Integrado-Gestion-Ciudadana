import * as gestionService from "./gestion.service.js";
import { responderError } from "../comun/atencion.utils.js";

const MENSAJE_ERROR = "Ocurrio un error al gestionar la solicitud.";

function crearManejador(operacion) {
  return async (req, res) => {
    try {
      const data = await operacion(
        req.auth,
        req.params.idSolicitud,
        req.body
      );

      return res.status(201).json({ success: true, data });
    } catch (error) {
      return responderError(res, error, MENSAJE_ERROR);
    }
  };
}

// POST: observar y solicitar la correccion (EN_REVISION -> OBSERVADA).
export const observarSolicitud = crearManejador(
  gestionService.observarSolicitud
);

// POST: aprobar (RF-10).
export const aprobarSolicitud = crearManejador(
  gestionService.aprobarSolicitud
);

// POST: rechazar con justificacion (RF-10, RN-09).
export const rechazarSolicitud = crearManejador(
  gestionService.rechazarSolicitud
);
