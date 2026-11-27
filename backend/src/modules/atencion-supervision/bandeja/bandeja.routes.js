import { Router } from "express";

import { autenticarSesion } from "../../../middlewares/auth.middleware.js";
import * as bandejaController from "./bandeja.controller.js";

const router = Router();

// Solicitudes visibles para el contexto activo.
// La autorizacion fina (que alcance ve cada perfil) la decide el
// servicio a partir de los permisos del contexto.
router.get(
  "/solicitudes",
  autenticarSesion,
  bandejaController.listarSolicitudes
);

export default router;
