import { Router } from "express";
import { autenticarSesion } from "../../middlewares/auth.middleware.js";
import { obtenerResumenDashboard } from "./resumen.service.js";

const router = Router();

router.get("/", autenticarSesion, async (req, res) => {
  try {
    const data = await obtenerResumenDashboard(req.auth);
    return res.status(200).json({ success: true, data });
  } catch (error) {
    console.error("Error al obtener el resumen institucional:", error.message);
    return res.status(500).json({
      success: false,
      message: "No fue posible cargar los indicadores del resumen.",
    });
  }
});

export default router;