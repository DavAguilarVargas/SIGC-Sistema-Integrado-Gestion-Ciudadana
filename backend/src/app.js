import "dotenv/config";
import express from "express";
import cors from "cors";
import { pool } from "./config/database.js";

const app = express();

app.use(
  cors({
    origin: process.env.FRONTEND_ORIGIN || "http://localhost:5173",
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

// Comprobar la conexion real con PostgreSQL.
app.get("/api/health/db", async (req, res) => {
  try {
    const resultado = await pool.query(`
      SELECT
        current_database() AS database,
        current_user AS db_user,
        CURRENT_TIMESTAMP AS server_time
    `);

    res.status(200).json({
      success: true,
      message: "Conexion con PostgreSQL establecida correctamente",
      database: resultado.rows[0].database,
      user: resultado.rows[0].db_user,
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

// Respuesta para rutas inexistentes.
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: "Ruta no encontrada",
  });
});

export default app;