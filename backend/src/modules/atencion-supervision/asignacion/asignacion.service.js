import * as asignacionRepository from "./asignacion.repository.js";
import {
  crearError,
  tienePermiso,
  validarIdPositivo,
} from "../comun/atencion.utils.js";

const LONGITUD_MAXIMA_MOTIVO = 500;

// El supervisor actua siempre dentro de una institucion (RN-05).
function obtenerContextoInstitucional(auth) {
  const contexto = auth.contexto_activo;

  if (!contexto || contexto.id_institucion === null) {
    throw crearError(
      "Selecciona un contexto institucional para asignar solicitudes.",
      403
    );
  }

  return {
    idInstitucion: contexto.id_institucion,
    idUnidad: contexto.id_unidad ?? null,
  };
}

function exigirAlgunPermisoDeAsignacion(auth) {
  if (
    !tienePermiso(auth.permisos, "SOLICITUD_ASIGNAR") &&
    !tienePermiso(auth.permisos, "SOLICITUD_REASIGNAR")
  ) {
    throw crearError("No tienes permiso para asignar solicitudes.", 403);
  }
}

export async function listarFuncionariosAsignables(auth) {
  exigirAlgunPermisoDeAsignacion(auth);

  return await asignacionRepository.listarFuncionariosAsignables(
    obtenerContextoInstitucional(auth)
  );
}

export async function asignarSolicitud(auth, idSolicitud, cuerpo) {
  const { idInstitucion, idUnidad } = obtenerContextoInstitucional(auth);

  const id = validarIdPositivo(idSolicitud, "El ID de solicitud");

  if (cuerpo === null || typeof cuerpo !== "object" || Array.isArray(cuerpo)) {
    throw crearError("El cuerpo de la solicitud no es valido.");
  }

  const idFuncionarioDestino = validarIdPositivo(
    cuerpo.idFuncionario,
    "El ID de funcionario"
  );

  let motivo = null;

  if (cuerpo.motivo !== undefined && cuerpo.motivo !== null) {
    if (typeof cuerpo.motivo !== "string") {
      throw crearError("El motivo debe ser texto.");
    }

    motivo = cuerpo.motivo.trim() || null;

    if (motivo && motivo.length > LONGITUD_MAXIMA_MOTIVO) {
      throw crearError(
        `El motivo no puede superar ${LONGITUD_MAXIMA_MOTIVO} caracteres.`
      );
    }
  }

  // Decidir si es asignacion o reasignacion para exigir el permiso
  // correspondiente. El repositorio lo vuelve a comprobar bajo bloqueo.
  const activa = await asignacionRepository.obtenerAsignacionActiva(id);
  const esReasignacion = Boolean(activa);

  const permisoRequerido = esReasignacion
    ? "SOLICITUD_REASIGNAR"
    : "SOLICITUD_ASIGNAR";

  if (!tienePermiso(auth.permisos, permisoRequerido)) {
    throw crearError(
      esReasignacion
        ? "No tienes permiso para reasignar solicitudes."
        : "No tienes permiso para asignar solicitudes.",
      403
    );
  }

  return await asignacionRepository.asignarSolicitud({
    idSolicitud: id,
    idFuncionarioDestino,
    idUsuarioSupervisor: auth.id_usuario,
    idInstitucion,
    idUnidad,
    esReasignacion,
    motivo,
  });
}
