
import { pool } from "../src/config/database.js";

const tablas = [
  "institucion",
  "unidad_organizativa",
  "tramite",
  "requisito",
  "tramite_requisito",
  "mecanismo_autenticacion",
  "tramite_autenticacion",
];

try {
  // Consultar la estructura de las columnas.
  const columnas = await pool.query(
    `SELECT
       table_name,
       column_name,
       data_type,
       udt_name,
       is_nullable,
       column_default
     FROM information_schema.columns
     WHERE table_schema = $1
       AND table_name = ANY($2)
     ORDER BY table_name, ordinal_position`,
    ["public", tablas]
  );

  console.log("\nCOLUMNAS DE LAS TABLAS:");
  console.table(columnas.rows);

  // Consultar las restricciones directamente desde PostgreSQL.
  const restricciones = await pool.query(
    `SELECT
       t.relname AS table_name,
       c.conname AS constraint_name,
       CASE c.contype
         WHEN 'p' THEN 'PRIMARY KEY'
         WHEN 'f' THEN 'FOREIGN KEY'
         WHEN 'u' THEN 'UNIQUE'
         WHEN 'c' THEN 'CHECK'
         WHEN 'x' THEN 'EXCLUSION'
         ELSE c.contype::text
       END AS constraint_type,
       pg_get_constraintdef(c.oid, true) AS definition
     FROM pg_constraint c
     JOIN pg_class t
       ON t.oid = c.conrelid
     JOIN pg_namespace n
       ON n.oid = t.relnamespace
     WHERE n.nspname = $1
       AND t.relname = ANY($2)
     ORDER BY t.relname, constraint_type, c.conname`,
    ["public", tablas]
  );

  console.log("\nRESTRICCIONES Y RELACIONES:");
  console.table(restricciones.rows);

} catch (error) {
  console.error("Error al inspeccionar el esquema:", error.message);
  process.exitCode = 1;

} finally {
  await pool.end();
}
