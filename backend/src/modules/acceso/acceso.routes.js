import { Router } from "express";

import * as accesoController from "./acceso.controller.js";

import {
  autenticarSesion,
  validarOrigen,
} from "../../middlewares/auth.middleware.js";

const router = Router();

// Inicio de sesion.
router.post(
  "/login",
  validarOrigen,
  accesoController.iniciarSesion
);

// Consultar sesion y contexto activo.
router.get(
  "/sesion",
  autenticarSesion,
  accesoController.obtenerSesion
);

// Seleccionar un contexto.
// El servicio valida la sesion antes de cambiar el contexto.
router.post(
  "/contexto",
  validarOrigen,
  accesoController.seleccionarContexto
);

// Cerrar sesion.
router.post(
  "/logout",
  validarOrigen,
  accesoController.cerrarSesion
);

export default router;