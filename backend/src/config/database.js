import pg from "pg";

const { Pool } = pg;

const esProduccion = process.env.NODE_ENV === "production";
const tieneDatabaseUrl =
  typeof process.env.DATABASE_URL === "string" &&
  process.env.DATABASE_URL.trim() !== "";

let configuracionPool;

if (tieneDatabaseUrl) {
  configuracionPool = {
    connectionString: process.env.DATABASE_URL.trim(),
    ssl: esProduccion ? { rejectUnauthorized: false } : false,
    max: 10,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 10000,
  };
} else {
  const requeridas = ["DB_HOST", "DB_PORT", "DB_NAME", "DB_USER", "DB_PASSWORD"];
  const faltantes = requeridas.filter(
    (nombre) => !process.env[nombre] || process.env[nombre].trim() === ""
  );

  if (faltantes.length > 0) {
    throw new Error(
      `Faltan variables de entorno: ${faltantes.join(", ")}`
    );
  }

  configuracionPool = {
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT),
    database: process.env.DB_NAME,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    ssl: esProduccion ? { rejectUnauthorized: false } : false,
  };
}

export const pool = new Pool(configuracionPool);