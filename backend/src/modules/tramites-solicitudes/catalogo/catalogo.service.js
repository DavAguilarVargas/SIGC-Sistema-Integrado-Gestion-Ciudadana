
import * as catalogoRepository from "./catalogo.repository.js";

const LONGITUD_MAXIMA_BUSQUEDA = 100;

// Crear errores de validacion para las solicitudes.
function crearErrorValidacion(mensaje) {
  const error = new Error(mensaje);
  error.statusCode = 400;
  return error;
}

// Validar identificadores positivos.
function validarIdPositivo(valor, nombreCampo) {
  if (
    typeof valor !== "string" &&
    typeof valor !== "number"
  ) {
    throw crearErrorValidacion(
      `${nombreCampo} debe ser un identificador valido.`
    );
  }

  if (typeof valor === "string" && valor.trim() === "") {
    throw crearErrorValidacion(
      `${nombreCampo} es obligatorio.`
    );
  }

  const id = Number(valor);

  if (!Number.isSafeInteger(id) || id <= 0) {
    throw crearErrorValidacion(
      `${nombreCampo} debe ser un entero positivo.`
    );
  }

  return id;
}

// Normalizar y validar el texto de busqueda.
function normalizarBusqueda(busqueda) {
  if (busqueda === undefined || busqueda === null) {
    return null;
  }

  if (typeof busqueda !== "string") {
    throw crearErrorValidacion(
      "El parametro de busqueda debe ser texto."
    );
  }

  const texto = busqueda.trim();

  if (texto.length > LONGITUD_MAXIMA_BUSQUEDA) {
    throw crearErrorValidacion(
      `La busqueda no puede superar ${LONGITUD_MAXIMA_BUSQUEDA} caracteres.`
    );
  }

  return texto || null;
}

// Listar instituciones activas.
export async function listarInstituciones() {
  return await catalogoRepository.listarInstituciones();
}

// Obtener una institucion por su ID.
export async function obtenerInstitucion(idInstitucion) {
  const id = validarIdPositivo(
    idInstitucion,
    "El ID de institucion"
  );

  return await catalogoRepository.obtenerInstitucionPorId(id);
}

// Listar unidades de una institucion.
export async function listarUnidadesPorInstitucion(idInstitucion) {
  const id = validarIdPositivo(
    idInstitucion,
    "El ID de institucion"
  );

  return await catalogoRepository.listarUnidadesPorInstitucion(id);
}

// Listar tramites con filtros opcionales.
export async function listarTramites(filtros = {}) {
  if (
    filtros === null ||
    typeof filtros !== "object" ||
    Array.isArray(filtros)
  ) {
    throw crearErrorValidacion(
      "Los filtros de busqueda no son validos."
    );
  }

  const idInstitucion =
    filtros.idInstitucion === undefined ||
    filtros.idInstitucion === null ||
    filtros.idInstitucion === ""
      ? null
      : validarIdPositivo(
          filtros.idInstitucion,
          "El ID de institucion"
        );

  const busqueda = normalizarBusqueda(filtros.busqueda);

  return await catalogoRepository.listarTramites({
    idInstitucion,
    busqueda,
  });
}

// Obtener el detalle de un tramite.
export async function obtenerTramite(idTramite) {
  const id = validarIdPositivo(
    idTramite,
    "El ID de tramite"
  );

  return await catalogoRepository.obtenerTramitePorId(id);
}
