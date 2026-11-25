import { pool } from "../src/config/database.js";

try {
  const resultado = await pool.query(`
    SELECT
      current_database() AS database,
      current_user AS db_user,
      CURRENT_TIMESTAMP AS server_time
  `);

  console.log("Conexion PostgreSQL establecida correctamente.");
  console.log("Base de datos:", resultado.rows[0].database);
  console.log("Usuario:", resultado.rows[0].db_user);
  console.log("Hora del servidor:", resultado.rows[0].server_time);

} catch (error) {
  console.error("No se pudo establecer la conexion con PostgreSQL.");
  console.error("Codigo:", error.code ?? "No disponible");
  console.error("Detalle:", error.message);

  process.exitCode = 1;

} finally {
  await pool.end();
}
