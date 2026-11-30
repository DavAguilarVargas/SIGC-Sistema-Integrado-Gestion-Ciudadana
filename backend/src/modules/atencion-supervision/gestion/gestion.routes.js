import { Router } from "express";

import {
  autenticarSesion,
  validarOrigen,
} from "../../../middlewares/auth.middleware.js";
import * as gestionController from "./gestion.controller.js";

const router = Router();

// Observar y solicitar la corrección (EN_REVISION -> OBSERVADA).
router.post(
  "/solicitudes/:idSolicitud/observacion",
  validarOrigen,
  autenticarSesion,
  gestionController.observarSolicitud
);

// Aprobar: pasa a PENDIENTE_PAGO o EN_EMISION según el trámite.
router.post(
  "/solicitudes/:idSolicitud/aprobacion",
  validarOrigen,
  autenticarSesion,
  gestionController.aprobarSolicitud
);

// Rechazar con justificación obligatoria.
router.post(
  "/solicitudes/:idSolicitud/rechazo",
  validarOrigen,
  autenticarSesion,
  gestionController.rechazarSolicitud
);

// Emitir resultado y finalizar el trámite (EN_EMISION -> FINALIZADA).
router.post(
  "/solicitudes/:idSolicitud/finalizacion",
  validarOrigen,
  autenticarSesion,
  gestionController.finalizarSolicitud
);

export default router;