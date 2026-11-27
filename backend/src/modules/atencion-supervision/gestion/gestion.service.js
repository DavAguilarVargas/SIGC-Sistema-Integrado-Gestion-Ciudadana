import * as gestionRepository from "./gestion.repository.js";
import {
  crearError,
  tienePermiso,
  validarIdPositivo,
} from "../comun/atencion.utils.js";

const LONGITUD_MINIMA_DESCRIPCION = 10;
const LONGITUD_MAXIMA_DESCRIPCION = 1000;

// Observar una solicitud equivale a registrar la observacion (RN-08)
// y solicitar la correccion documental al ciudadano. Por eso se exigen
// ambos permisos.
export async function observarSolicitud(auth, idSolicitud, cuerpo) {
  if (
    !tienePermiso(auth.permisos, "OBSERVACION_REGISTRAR") ||
    !tienePermiso(auth.permisos, "CORRECCION_SOLICITAR")
  ) {
    throw crearError(
      "No tienes permiso para observar solicitudes.",
      403
    );
  }

  const contexto = auth.contexto_activo;

  if (!contexto || contexto.id_institucion === null) {
    throw crearError(
      "Selecciona un contexto institucional para gestionar solicitudes.",
      403
    );
  }

  const id = validarIdPositivo(idSolicitud, "El ID de solicitud");

  if (cuerpo === null || typeof cuerpo !== "object" || Array.isArray(cuerpo)) {
    throw crearError("El cuerpo de la solicitud no es valido.");
  }

  if (typeof cuerpo.descripcion !== "string") {
    throw crearError("La descripcion de la observacion es obligatoria.");
  }

  const descripcion = cuerpo.descripcion.trim();

  if (descripcion.length < LONGITUD_MINIMA_DESCRIPCION) {
    throw crearError(
      `La descripcion debe tener al menos ${LONGITUD_MINIMA_DESCRIPCION} caracteres.`
    );
  }

  if (descripcion.length > LONGITUD_MAXIMA_DESCRIPCION) {
    throw crearError(
      `La descripcion no puede superar ${LONGITUD_MAXIMA_DESCRIPCION} caracteres.`
    );
  }

  return await gestionRepository.observarSolicitud({
    idSolicitud: id,
    idUsuarioFuncionario: auth.id_usuario,
    idInstitucion: contexto.id_institucion,
    descripcion,
  });
}
