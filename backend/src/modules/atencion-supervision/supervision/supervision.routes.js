import { Router } from "express";
import { autenticarSesion } from "../../../middlewares/auth.middleware.js";
import * as supervisionController from "./supervision.controller.js";

const router = Router();

router.get(
  "/indicadores",
  autenticarSesion,
  supervisionController.obtenerIndicadores
);

export default router;