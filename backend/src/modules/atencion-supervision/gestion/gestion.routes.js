import { Router } from "express";

import {
  autenticarSesion,
  validarOrigen,
} from "../../../middlewares/auth.middleware.js";
import * as gestionController from "./gestion.controller.js";

const router = Router();

// Observar y solicitar la correccion (EN_REVISION -> OBSERVADA).
router.post(
  "/solicitudes/:idSolicitud/observacion",
  validarOrigen,
  autenticarSesion,
  gestionController.observarSolicitud
);

// Aprobar: pasa a PENDIENTE_PAGO o EN_EMISION segun el tramite.
router.post(
  "/solicitudes/:idSolicitud/aprobacion",
  validarOrigen,
  autenticarSesion,
  gestionController.aprobarSolicitud
);

// Rechazar con justificacion obligatoria.
router.post(
  "/solicitudes/:idSolicitud/rechazo",
  validarOrigen,
  autenticarSesion,
  gestionController.rechazarSolicitud
);

export default router;
