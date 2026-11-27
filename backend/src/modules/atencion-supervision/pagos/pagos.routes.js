import { Router } from "express";
import { autenticarSesion } from "../../../middlewares/auth.middleware.js";
import * as pagosController from "./pagos.controller.js";

const router = Router();

router.get("/ordenes-cobro", autenticarSesion, pagosController.listarOrdenes);
router.post("/ordenes-cobro", autenticarSesion, pagosController.crearOrden);
router.post(
  "/ordenes-cobro/:idOrden/pagos",
  autenticarSesion,
  pagosController.registrarPago
);

export default router;