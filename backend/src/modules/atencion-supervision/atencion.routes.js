import { Router } from "express";

import bandejaRoutes from "./bandeja/bandeja.routes.js";
import asignacionRoutes from "./asignacion/asignacion.routes.js";
import gestionRoutes from "./gestion/gestion.routes.js";

// Agrupa las rutas de Atencion y Supervision para que app.js
// solo necesite registrar un router.
const router = Router();

router.use(bandejaRoutes);
router.use(asignacionRoutes);
router.use(gestionRoutes);

export default router;
