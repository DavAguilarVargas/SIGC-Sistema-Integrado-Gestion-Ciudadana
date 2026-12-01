import { Router } from "express";
import {
  autenticarSesion,
  validarOrigen,
} from "../../middlewares/auth.middleware.js";
import * as adminController from "./administracion.controller.js";

const router = Router();

// Instituciones
router.get(
  "/instituciones",
  autenticarSesion,
  adminController.listarInstituciones
);
router.post(
  "/instituciones",
  validarOrigen,
  autenticarSesion,
  adminController.crearInstitucion
);
router.patch(
  "/instituciones/:idInstitucion/estado",
  validarOrigen,
  autenticarSesion,
  adminController.actualizarEstadoInstitucion
);

// Unidades organizativas
router.get("/unidades", autenticarSesion, adminController.listarUnidades);
router.post(
  "/unidades",
  validarOrigen,
  autenticarSesion,
  adminController.crearUnidad
);
router.patch(
  "/unidades/:idUnidad/estado",
  validarOrigen,
  autenticarSesion,
  adminController.actualizarEstadoUnidad
);

// Tramites
router.get("/tramites", autenticarSesion, adminController.listarTramites);
router.post(
  "/tramites",
  validarOrigen,
  autenticarSesion,
  adminController.crearTramite
);
router.patch(
  "/tramites/:idTramite/estado",
  validarOrigen,
  autenticarSesion,
  adminController.actualizarEstadoTramite
);

// Roles y usuarios
router.get("/roles", autenticarSesion, adminController.listarRoles);
router.get("/usuarios", autenticarSesion, adminController.listarUsuarios);
router.post(
  "/usuarios",
  validarOrigen,
  autenticarSesion,
  adminController.crearUsuario
);
router.post(
  "/usuarios/:idUsuario/roles",
  validarOrigen,
  autenticarSesion,
  adminController.asignarRolUsuario
);
router.delete(
  "/usuario-roles/:idUsuarioRol",
  validarOrigen,
  autenticarSesion,
  adminController.revocarRolUsuario
);
router.patch(
  "/usuarios/:idUsuario/estado",
  validarOrigen,
  autenticarSesion,
  adminController.actualizarEstadoUsuario
);

export default router;