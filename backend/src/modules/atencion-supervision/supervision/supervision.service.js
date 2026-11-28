import * as supervisionRepository from "./supervision.repository.js";
import { crearError, tienePermiso } from "../comun/atencion.utils.js";

function obtenerContextoSupervision(auth) {
  const contexto = auth.contexto_activo;

  if (!contexto || contexto.id_institucion === null) {
    throw crearError(
      "Selecciona un contexto institucional para consultar supervision.",
      403
    );
  }

  return {
    idInstitucion: contexto.id_institucion,
    idUnidad: contexto.id_unidad ?? null,
  };
}

export async function obtenerIndicadores(auth) {
  const rol = auth.contexto_activo?.rol;
  const tienePermisoSup =
    tienePermiso(auth.permisos, "SUPERVISION_CONSULTAR") ||
    tienePermiso(auth.permisos, "SOLICITUD_ASIGNAR") ||
    tienePermiso(auth.permisos, "SOLICITUD_REASIGNAR") ||
    rol === "SUPERVISOR_INSTITUCIONAL";

  if (!tienePermisoSup) {
    throw crearError(
      "No tienes permiso para consultar indicadores de supervision.",
      403
    );
  }

  return await supervisionRepository.obtenerIndicadoresSupervision(
    obtenerContextoSupervision(auth)
  );
}