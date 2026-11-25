import "dotenv/config";
import pg from "pg";
import { readFileSync } from "node:fs";

const { Pool } = pg;

// Verificar las variables de conexion necesarias.
const variablesRequeridas = [
  "DB_HOST",
  "DB_PORT",
  "DB_NAME",
  "DB_USER",
  "DB_PASSWORD",
];

const variablesFaltantes = variablesRequeridas.filter(
  (variable) => !process.env[variable]
);

if (variablesFaltantes.length > 0) {
  throw new Error(
    `Faltan variables de entorno: ${variablesFaltantes.join(", ")}`
  );
}

// Cargar el certificado raiz de Supabase.
const certificado = readFileSync(
  new URL("../../certs/supabase-root.crt", import.meta.url),
  "utf8"
);

// Crear el conjunto de conexiones PostgreSQL.
export const pool = new Pool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT),
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,

  // Conexion cifrada con verificacion del certificado.
  ssl: {
    ca: certificado,
    rejectUnauthorized: true,
  },

  max: 5,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000,

  application_name: "SIGC-backend",
});

// Capturar errores de conexiones inactivas.
pool.on("error", (error) => {
  console.error(
    "Error inesperado en una conexion PostgreSQL:",
    error.message
  );
});
