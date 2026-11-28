import "dotenv/config";
import express from "express";
import cors from "cors";
import { pool } from "./config/database.js";
import catalogoRoutes from "./modules/tramites-solicitudes/catalogo/catalogo.routes.js";
import accesoRoutes from "./modules/acceso/acceso.routes.js";
import atencionRoutes from "./modules/atencion-supervision/atencion.routes.js";

import solicitudesRoutes from "./modules/tramites-solicitudes/solicitudes/solicitudes.routes.js";

const app = express();

// Configuración de middleware.
app.use(
  cors({
    origin: process.env.FRONTEND_ORIGIN || "http://localhost:5173",
    credentials: true,
  })
);

app.use(express.json());

// Comprobar el funcionamiento general de la API.
app.get("/api/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "API SIGC funcionando correctamente",
    timestamp: new Date().toISOString(),
  });
});

// Comprobar la conexión real con PostgreSQL.
app.get("/api/health/db", async (req, res) => {
  try {
    const resultado = await pool.query(`
      SELECT
        current_database() AS database,
        CURRENT_TIMESTAMP AS server_time
    `);

    res.status(200).json({
      success: true,
      message: "Conexion con PostgreSQL establecida correctamente",
      database: resultado.rows[0].database,
      serverTime: resultado.rows[0].server_time,
    });

  } catch (error) {
    console.error("Error al consultar PostgreSQL:", error.message);

    res.status(503).json({
      success: false,
      message: "La base de datos no esta disponible",
    });
  }
});

// Rutas del catálogo de trámites.
app.use("/api/catalogo", catalogoRoutes);

// Rutas del modulo de acceso y autenticacion.
app.use("/api/acceso", accesoRoutes);

// Rutas de solicitudes ciudadanas.
app.use("/api/solicitudes", solicitudesRoutes);

// Rutas de atencion y supervision institucional.
app.use("/api/atencion", atencionRoutes);
// Respuesta para rutas inexistentes.
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: "Ruta no encontrada",
  });
});

export default app;