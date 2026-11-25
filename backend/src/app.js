import "dotenv/config";
import express from "express";
import cors from "cors";

const app = express();

app.use(
  cors({
    origin: process.env.FRONTEND_ORIGIN || "http://localhost:5173",
  })
);

app.use(express.json());

// Ruta de comprobación del funcionamiento de la API
app.get("/api/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "API SIGC funcionando correctamente",
    timestamp: new Date().toISOString(),
  });
});

// Respuesta para rutas inexistentes
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: "Ruta no encontrada",
  });
});

export default app;
