import { Router } from "express";

import {
  autenticarSesion,
  validarOrigen,
} from "../../../middlewares/auth.middleware.js";
import * as gestionController from "./gestion.controller.js";

const router = Router();

// Observar una solicitud y solicitar la correccion (EN_REVISION -> OBSERVADA).
router.post(
  "/solicitudes/:idSolicitud/observacion",
  validarOrigen,
  autenticarSesion,
  gestionController.observarSolicitud
);

export default router;
