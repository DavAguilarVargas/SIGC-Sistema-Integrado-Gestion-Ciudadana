import { Router } from "express";
import {
  autenticarSesion,
  validarOrigen,
} from "../../../middlewares/auth.middleware.js";
import * as supervisionController from "./supervision.controller.js";

const router = Router();

router.get(
  "/indicadores",
  autenticarSesion,
  supervisionController.obtenerIndicadores
);

router.get(
  "/reportes",
  autenticarSesion,
  supervisionController.obtenerReporteGestion
);

router.get(
  "/controles",
  autenticarSesion,
  supervisionController.listarControles
);

router.post(
  "/solicitudes/:idSolicitud/controles",
  validarOrigen,
  autenticarSesion,
  supervisionController.registrarControl
);

export default router;