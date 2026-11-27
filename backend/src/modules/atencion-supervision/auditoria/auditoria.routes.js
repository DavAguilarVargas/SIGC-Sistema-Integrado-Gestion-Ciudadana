import { Router } from "express";
import { autenticarSesion } from "../../../middlewares/auth.middleware.js";
import * as auditoriaController from "./auditoria.controller.js";

const router = Router();

router.get("/auditoria", autenticarSesion, auditoriaController.listarAuditoria);

export default router;