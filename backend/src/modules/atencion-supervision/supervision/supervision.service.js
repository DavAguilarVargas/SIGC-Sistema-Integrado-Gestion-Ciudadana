import * as supervisionRepository from "./supervision.repository.js";
import {
  crearError,
  tienePermiso,
  validarIdPositivo,
} from "../comun/atencion.utils.js";

const TIPOS_HALLAZGO_VALIDOS = [
  "RETRASO_PLAZO",
  "OBSERVACION_DOCUMENTAL",
  "INCUMPLIMIENTO_NORMATIVO",
  "SEGUIMIENTO_PREVENTIVO",
  "OTRO_HALLAZGO",
];

const ESTADOS_CONTROL_INICIAL = ["ABIERTO", "EN_SEGUIMIENTO"];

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
    tienePermiso(auth.permisos, "GESTION_SUPERVISAR") ||
    tienePermiso(auth.permisos, "CONTROL_TRAMITE_REGISTRAR") ||
    tienePermiso(auth.permisos, "SOLICITUD_ASIGNAR") ||
    tienePermiso(auth.permisos, "SOLICITUD_REASIGNAR") ||
    rol === "SUPERVISOR_INSTITUCIONAL";

  if (!tienePermisoSup) {
    throw crearError(
      "No tienes permiso para consultar indicadores, reportes o controles de supervision.",
      403
    );
  }
}

function validarPermisoControl(auth) {
  const rol = auth.contexto_activo?.rol;
  const autorizado =
    tienePermiso(auth.permisos, "CONTROL_TRAMITE_REGISTRAR") ||
    tienePermiso(auth.permisos, "GESTION_SUPERVISAR") ||
    rol === "SUPERVISOR_INSTITUCIONAL";

  if (!autorizado) {
    throw crearError(
      "No tienes permiso para registrar controles de supervision.",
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

export async function listarControles(auth, query = {}) {
  validarPermisoSupervision(auth);
  const contexto = obtenerContextoSupervision(auth);

  const idSolicitud =
    query.id_solicitud !== undefined && query.id_solicitud !== ""
      ? validarIdPositivo(query.id_solicitud, "El ID de solicitud")
      : null;

  const limite = Math.min(Math.max(Number(query.limite) || 30, 1), 100);

  return await supervisionRepository.listarControlesSupervision({
    ...contexto,
    idSolicitud,
    limite,
  });
}

export async function registrarControl(auth, idSolicitudParam, cuerpo = {}) {
  validarPermisoControl(auth);
  const contexto = obtenerContextoSupervision(auth);
  const idSolicitud = validarIdPositivo(
    idSolicitudParam,
    "El ID de solicitud"
  );

  if (!cuerpo || typeof cuerpo !== "object" || Array.isArray(cuerpo)) {
    throw crearError("El cuerpo de la solicitud no es valido.", 400);
  }

  const tipoRaw = String(cuerpo.tipo_hallazgo || "").trim().toUpperCase();
  if (!TIPOS_HALLAZGO_VALIDOS.includes(tipoRaw)) {
    throw crearError(
      "Selecciona un tipo de hallazgo valido para el control.",
      400
    );
  }

  const descripcion = String(cuerpo.descripcion || "").trim();
  if (descripcion.length < 10) {
    throw crearError(
      "La descripcion del hallazgo debe tener al menos 10 caracteres.",
      400
    );
  }
  if (descripcion.length > 1000) {
    throw crearError(
      "La descripcion del hallazgo no puede superar los 1000 caracteres.",
      400
    );
  }

  const estadoRaw = String(cuerpo.estado || "ABIERTO").trim().toUpperCase();
  const estado = ESTADOS_CONTROL_INICIAL.includes(estadoRaw)
    ? estadoRaw
    : "ABIERTO";

  return await supervisionRepository.registrarControlTramiteTransaccion({
    idSolicitud,
    idUsuarioSupervisor: auth.id_usuario,
    idInstitucion: contexto.idInstitucion,
    idUnidad: contexto.idUnidad,
    tipoHallazgo: tipoRaw,
    descripcion,
    estado,
  });
}