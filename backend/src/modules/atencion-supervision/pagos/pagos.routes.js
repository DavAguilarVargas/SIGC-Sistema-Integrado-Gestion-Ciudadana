import { Router } from "express";
import {
  autenticarSesion,
  validarOrigen,
} from "../../../middlewares/auth.middleware.js";
import * as pagosController from "./pagos.controller.js";

const router = Router();

router.get("/ordenes-cobro", autenticarSesion, pagosController.listarOrdenes);
router.post(
  "/ordenes-cobro",
  validarOrigen,
  autenticarSesion,
  pagosController.crearOrden
);
router.post(
  "/ordenes-cobro/:idOrden/pagos",
  validarOrigen,
  autenticarSesion,
  pagosController.registrarPago
);

export default router;