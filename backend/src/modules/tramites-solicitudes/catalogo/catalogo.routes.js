
import { Router } from "express";

import {
  listarInstituciones,
  obtenerInstitucion,
  listarUnidadesPorInstitucion,
  listarTramites,
  obtenerTramite,
} from "./catalogo.controller.js";

const router = Router();

// Instituciones.
router.get("/instituciones", listarInstituciones);

router.get(
  "/instituciones/:idInstitucion",
  obtenerInstitucion
);

// Unidades organizativas de una institución.
router.get(
  "/instituciones/:idInstitucion/unidades",
  listarUnidadesPorInstitucion
);

// Trámites.
router.get("/tramites", listarTramites);

router.get(
  "/tramites/:idTramite",
  obtenerTramite
);

export default router;
