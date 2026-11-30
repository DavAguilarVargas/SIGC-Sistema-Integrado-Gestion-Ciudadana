import { Router } from "express";
import {
  autenticarSesion,
  validarOrigen,
} from "../../../middlewares/auth.middleware.js";
import * as controller from "./notificaciones.controller.js";

const router = Router();

router.use(autenticarSesion);

router.get("/", controller.listar);
router.post("/leidas", validarOrigen, controller.marcarTodasLeidas);
router.post("/:idNotificacion/leida", validarOrigen, controller.marcarLeida);

export default router;
