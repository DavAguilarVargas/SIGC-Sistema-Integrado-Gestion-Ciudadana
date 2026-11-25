
import { pool } from "../src/config/database.js";

import {
  listarInstituciones,
  obtenerInstitucion,
  listarUnidadesPorInstitucion,
  listarTramites,
  obtenerTramite,
} from "../src/modules/tramites-solicitudes/catalogo/catalogo.service.js";

let fallos = 0;

async function probar(nombre, operacion, validarResultado) {
  try {
    const resultado = await operacion();

    if (!validarResultado(resultado)) {
      throw new Error("El resultado no cumple la condición esperada.");
    }

    console.log(`OK: ${nombre}`);

  } catch (error) {
    fallos++;
    console.error(`ERROR: ${nombre} - ${error.message}`);
  }
}

async function probarError400(nombre, operacion) {
  try {
    await operacion();

    fallos++;
    console.error(`ERROR: ${nombre} - No se rechazó el dato inválido.`);

  } catch (error) {
    if (error.statusCode === 400) {
      console.log(`OK: ${nombre}`);
    } else {
      fallos++;
      console.error(`ERROR: ${nombre} - ${error.message}`);
    }
  }
}

try {
  console.log("\n===== PRUEBAS DEL SERVICIO DE CATÁLOGO =====\n");

  // Consultas con parámetros válidos.
  await probar(
    "Listar instituciones devuelve un arreglo",
    () => listarInstituciones(),
    Array.isArray
  );

  await probar(
    "Listar unidades devuelve un arreglo",
    () => listarUnidadesPorInstitucion(1),
    Array.isArray
  );

  await probar(
    "Buscar trámites devuelve un arreglo",
    () => listarTramites({
      idInstitucion: "1",
      busqueda: "  ",
    }),
    Array.isArray
  );

  await probar(
    "Obtener trámite devuelve un objeto o null",
    () => obtenerTramite(1),
    (resultado) =>
      resultado === null ||
      (
        typeof resultado === "object" &&
        !Array.isArray(resultado)
      )
  );

  // Validaciones de identificadores.
  await probarError400(
    "Rechazar ID de institución con texto",
    () => obtenerInstitucion("abc")
  );

  await probarError400(
    "Rechazar ID de institución igual a cero",
    () => obtenerInstitucion(0)
  );

  await probarError400(
    "Rechazar ID de unidad negativo",
    () => listarUnidadesPorInstitucion(-1)
  );

  await probarError400(
    "Rechazar ID de institución inválido en filtros",
    () => listarTramites({ idInstitucion: "abc" })
  );

  // Validación del texto de búsqueda.
  await probarError400(
    "Rechazar búsqueda superior a 100 caracteres",
    () => listarTramites({
      busqueda: "a".repeat(101),
    })
  );

  console.log("\n===== RESULTADO FINAL =====");
  console.log("Pruebas realizadas: 9");
  console.log("Pruebas fallidas:", fallos);
  console.log("Pruebas satisfactorias:", 9 - fallos);

  if (fallos > 0) {
    process.exitCode = 1;
  }

} catch (error) {
  fallos++;
  console.error("Error general durante las pruebas:", error.message);
  process.exitCode = 1;

} finally {
  await pool.end();
}
