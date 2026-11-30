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

function validarPermisoSupervision(auth) {
  const rol = auth.contexto_activo?.rol;
  const tienePermisoSup =
    tienePermiso(auth.permisos, "SUPERVISION_CONSULTAR") ||
    tienePermiso(auth.permisos, "SOLICITUD_ASIGNAR") ||
    tienePermiso(auth.permisos, "SOLICITUD_REASIGNAR") ||
    rol === "SUPERVISOR_INSTITUCIONAL";

  if (!tienePermisoSup) {
    throw crearError(
      "No tienes permiso para consultar indicadores o reportes de supervision.",
      403
    );
  }
}

export async function obtenerIndicadores(auth) {
  validarPermisoSupervision(auth);
  return await supervisionRepository.obtenerIndicadoresSupervision(
    obtenerContextoSupervision(auth)
  );
}

export async function obtenerReporteGestion(auth, query = {}) {
  validarPermisoSupervision(auth);
  const contexto = obtenerContextoSupervision(auth);

  const estado =
    typeof query.estado === "string" && query.estado.trim()
      ? query.estado.trim().toUpperCase()
      : null;

  return await supervisionRepository.obtenerReporteGestion({
    ...contexto,
    estado,
  });
}