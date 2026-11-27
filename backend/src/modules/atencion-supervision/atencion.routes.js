import { Router } from "express";

import bandejaRoutes from "./bandeja/bandeja.routes.js";
import asignacionRoutes from "./asignacion/asignacion.routes.js";
import gestionRoutes from "./gestion/gestion.routes.js";
import supervisionRoutes from "./supervision/supervision.routes.js";  
import auditoriaRoutes from "./auditoria/auditoria.routes.js";
import pagosRoutes from "./pagos/pagos.routes.js";

// Agrupa las rutas de Atencion y Supervision para que app.js
// solo necesite registrar un router.
const router = Router();

router.use(bandejaRoutes);
router.use(asignacionRoutes);
router.use(gestionRoutes);
router.use(supervisionRoutes);
router.use(auditoriaRoutes);
router.use(pagosRoutes);

export default router;
