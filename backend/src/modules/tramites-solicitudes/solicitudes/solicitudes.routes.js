import { Router } from "express";
import {
  autenticarSesion,
  validarOrigen,
} from "../../../middlewares/auth.middleware.js";
import * as controller from "./solicitudes.controller.js";

const router = Router();
router.use(autenticarSesion);
router.get("/", controller.listar);
router.get("/:idSolicitud", controller.obtener);
router.post(
  "/:idSolicitud/documentos/upload-url",
  validarOrigen,
  controller.prepararSubida
);
router.post(
  "/:idSolicitud/documentos/confirmar",
  validarOrigen,
  controller.confirmarSubida
);
router.get(
  "/:idSolicitud/documentos/:idDocumento/url",
  controller.urlDocumento
);
router.post("/:idSolicitud/subsanacion", validarOrigen, controller.subsanar);
router.post("/:idSolicitud/cancelacion", validarOrigen, controller.cancelar);
router.post("/", validarOrigen, controller.crear);
export default router;