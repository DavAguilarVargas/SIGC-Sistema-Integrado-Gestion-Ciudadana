import { Router } from "express";

import {
  autenticarSesion,
  validarOrigen,
} from "../../../middlewares/auth.middleware.js";
import * as asignacionController from "./asignacion.controller.js";

const router = Router();

// Funcionarios habilitados para recibir solicitudes.
router.get(
  "/funcionarios-asignables",
  autenticarSesion,
  asignacionController.listarFuncionariosAsignables
);

// Asignar o reasignar manualmente (RN-04).
// El servicio exige SOLICITUD_ASIGNAR o SOLICITUD_REASIGNAR segun
// exista o no una asignacion vigente.
router.post(
  "/solicitudes/:idSolicitud/asignacion",
  validarOrigen,
  autenticarSesion,
  asignacionController.asignarSolicitud
);

export default router;
