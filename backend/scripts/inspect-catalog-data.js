
import { pool } from "../src/config/database.js";

try {
  // Contar los registros de las tablas del catálogo.
  const conteos = await pool.query(`
    SELECT 'institucion' AS tabla, COUNT(*)::integer AS registros
    FROM institucion

    UNION ALL

    SELECT 'unidad_organizativa', COUNT(*)::integer
    FROM unidad_organizativa

    UNION ALL

    SELECT 'tramite', COUNT(*)::integer
    FROM tramite

    UNION ALL

    SELECT 'requisito', COUNT(*)::integer
    FROM requisito

    UNION ALL

    SELECT 'tramite_requisito', COUNT(*)::integer
    FROM tramite_requisito

    UNION ALL

    SELECT 'mecanismo_autenticacion', COUNT(*)::integer
    FROM mecanismo_autenticacion

    UNION ALL

    SELECT 'tramite_autenticacion', COUNT(*)::integer
    FROM tramite_autenticacion
  `);

  console.log("\nCANTIDAD DE REGISTROS:");
  console.table(conteos.rows);

  // Mostrar instituciones registradas.
  const instituciones = await pool.query(`
    SELECT id_institucion, nombre, sigla, estado
    FROM institucion
    ORDER BY nombre
    LIMIT 10
  `);

  console.log("\nINSTITUCIONES:");
  console.table(instituciones.rows);

  // Mostrar trámites e institución responsable.
  const tramites = await pool.query(`
    SELECT
      t.id_tramite,
      t.nombre,
      i.nombre AS institucion,
      t.costo,
      t.requiere_pago,
      t.plazo_dias,
      t.estado
    FROM tramite t
    JOIN institucion i
      ON i.id_institucion = t.id_institucion
    ORDER BY t.nombre
    LIMIT 10
  `);

  console.log("\nTRÁMITES:");
  console.table(tramites.rows);

  // Mostrar requisitos disponibles.
  const requisitos = await pool.query(`
    SELECT id_requisito, nombre, tipo
    FROM requisito
    ORDER BY nombre
    LIMIT 10
  `);

  console.log("\nREQUISITOS:");
  console.table(requisitos.rows);

  // Mostrar mecanismos de autenticación.
  const mecanismos = await pool.query(`
    SELECT id_mecanismo, nombre, estado
    FROM mecanismo_autenticacion
    ORDER BY nombre
  `);

  console.log("\nMECANISMOS DE AUTENTICACIÓN:");
  console.table(mecanismos.rows);

} catch (error) {
  console.error("Error al consultar los datos del catálogo:", error.message);
  process.exitCode = 1;

} finally {
  await pool.end();
}
