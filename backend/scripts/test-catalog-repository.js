
import { pool } from "../src/config/database.js";

import {
  listarInstituciones,
  obtenerInstitucionPorId,
  listarUnidadesPorInstitucion,
  listarTramites,
  obtenerTramitePorId,
} from "../src/modules/tramites-solicitudes/catalogo/catalogo.repository.js";

try {
  console.log("\n===== PRUEBAS DEL REPOSITORIO DE CATÁLOGO =====");

  // 1. Listar instituciones activas.
  const instituciones = await listarInstituciones();

  console.log("\n1. listarInstituciones()");
  console.log("Registros encontrados:", instituciones.length);
  console.table(instituciones);

  // 2. Obtener una institución por ID.
  const institucion = await obtenerInstitucionPorId(1);

  console.log("\n2. obtenerInstitucionPorId(1)");
  console.log(institucion || "Sin resultados");

  // 3. Listar unidades de una institución.
  const unidades = await listarUnidadesPorInstitucion(1);

  console.log("\n3. listarUnidadesPorInstitucion(1)");
  console.log("Registros encontrados:", unidades.length);
  console.table(unidades);

  // 4. Listar trámites activos.
  const tramites = await listarTramites();

  console.log("\n4. listarTramites()");
  console.log("Registros encontrados:", tramites.length);
  console.table(tramites);

  // 5. Obtener el detalle de un trámite.
  const tramite = await obtenerTramitePorId(1);

  console.log("\n5. obtenerTramitePorId(1)");
  console.log(tramite || "Sin resultados");

  console.log("\n===== PRUEBAS FINALIZADAS =====");

} catch (error) {
  console.error("\nError durante las pruebas:", error.message);
  process.exitCode = 1;

} finally {
  await pool.end();
}
