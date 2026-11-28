import * as auditoriaRepository from "./auditoria.repository.js";
import { ejecutarConSesionValida } from "../../acceso/acceso.service.js";
import { crearError, tienePermiso } from "../comun/atencion.utils.js";

// Validar los filtros de texto recibidos por query string.
function validarFiltroTexto(valor, nombre) {
  if (valor === undefined || valor === null) {
    return "";
  }

  if (typeof valor !== "string") {
    throw crearError(
      `El filtro ${nombre} debe ser texto.`,
      400
    );
  }

  return valor.trim();
}

// Validar los parametros numericos de paginacion.
function validarEntero(valor, predeterminado, nombre) {
  if (valor === undefined || valor === null || valor === "") {
    return predeterminado;
  }

  const numero = Number(valor);

  if (!Number.isSafeInteger(numero)) {
    throw crearError(
      `El parametro ${nombre} debe ser un entero valido.`,
      400
    );
  }

  return numero;
}

export async function consultarAuditoria(tokenSesion, filtros = {}) {
  if (
    filtros === null ||
    typeof filtros !== "object" ||
    Array.isArray(filtros)
  ) {
    throw crearError("Los filtros de auditoria no son validos.", 400);
  }

  const operacion = validarFiltroTexto(
    filtros.operacion,
    "operacion"
  );

  const entidadEntrada =
    filtros.entidad_afectada || filtros.entidad || "";

  const entidadAfectada = validarFiltroTexto(
    entidadEntrada,
    "entidad_afectada"
  );

  const limiteSolicitado = validarEntero(
    filtros.limite,
    25,
    "limite"
  );

  const desplazamientoSolicitado = validarEntero(
    filtros.desplazamiento,
    0,
    "desplazamiento"
  );

  const limite = Math.min(
    Math.max(limiteSolicitado, 1),
    100
  );

  const desplazamiento = Math.max(
    desplazamientoSolicitado,
    0
  );

  // No se concede acceso por nombre o categoria de rol.
  // La autorizacion depende del permiso vigente de la sesion.
  return ejecutarConSesionValida(
    tokenSesion,
    async (client, auth) => {
      const contexto = auth.contexto_activo;

      const esAuditorGlobal =
        contexto?.rol === "AUDITOR" &&
        contexto?.alcance === "GLOBAL" &&
        contexto?.id_institucion === null &&
        contexto?.id_unidad === null;

      if (
        !esAuditorGlobal ||
        !tienePermiso(auth.permisos, "AUDITORIA_CONSULTAR")
      ) {
        throw crearError(
          "La consulta requiere un contexto AUDITOR de alcance GLOBAL y el permiso correspondiente.",
          403
        );
      }

      return auditoriaRepository.listarRegistrosAuditoria({
        operacion,
        entidadAfectada,
        limite,
        desplazamiento,
        client,
      });
    }
  );
}
