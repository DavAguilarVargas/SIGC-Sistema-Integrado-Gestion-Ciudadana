import { Router } from "express";

import * as accesoController from "./acceso.controller.js";

import {
  autenticarSesion,
  validarOrigen,
} from "../../middlewares/auth.middleware.js";

const router = Router();

// Inicio de sesion con credenciales SIGC (CU-03).
router.post("/login", validarOrigen, accesoController.iniciarSesion);

// Registro ciudadano con contrastacion SEGIP (CU-02).
router.post("/registro", validarOrigen, accesoController.registrarCiudadano);

// Autenticacion mediante Ciudadania Digital y homologacion por CI (CU-04).
router.post(
  "/ciudadania-digital",
  validarOrigen,
  accesoController.iniciarSesionCiudadaniaDigital
);

// Consultar sesion y contexto activo.
router.get("/sesion", autenticarSesion, accesoController.obtenerSesion);

// Seleccionar un contexto.
router.post(
  "/contexto",
  validarOrigen,
  accesoController.seleccionarContexto
);

// Cerrar sesion.
router.post("/logout", validarOrigen, accesoController.cerrarSesion);

export default router;