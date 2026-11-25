import { pool } from "../src/config/database.js";

try {
  const resultado = await pool.query(`
    SELECT table_name
    FROM information_schema.tables
    WHERE table_schema = 'public'
      AND table_type = 'BASE TABLE'
    ORDER BY table_name;
  `);

  console.log("Tablas existentes en public:", resultado.rows.length);

  for (const fila of resultado.rows) {
    console.log("-", fila.table_name);
  }

} catch (error) {
  console.error("Error al consultar el esquema:", error.message);
  process.exitCode = 1;

} finally {
  await pool.end();
}
