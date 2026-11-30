import * as gestionRepository from "./gestion.repository.js";
import {
  crearError,
  tienePermiso,
  validarIdPositivo,
} from "../comun/atencion.utils.js";

const LONGITUD_MINIMA_TEXTO = 10;
const LONGITUD_MAXIMA_TEXTO = 1000;

function exigirPermisos(auth, permisosRequeridos, mensaje) {
  const autorizado = permisosRequeridos.every((permiso) =>
    tienePermiso(auth.permisos, permiso)
  );

  if (!autorizado) {
    throw crearError(mensaje, 403);
  }
}

// El funcionario actua siempre dentro de una institucion (RN-05).
function obtenerInstitucion(auth) {
  const contexto = auth.contexto_activo;

  if (!contexto || contexto.id_institucion === null) {
    throw crearError(
      "Selecciona un contexto institucional para gestionar solicitudes.",
      403
    );
  }

  return contexto.id_institucion;
}

function validarCuerpo(cuerpo) {
  if (cuerpo === null || typeof cuerpo !== "object" || Array.isArray(cuerpo)) {
    throw crearError("El cuerpo de la solicitud no es valido.");
  }
}

// Texto de la actuacion. Si es obligatorio, se exige longitud minima.
function validarTexto(valor, nombreCampo, { obligatorio }) {
  if (valor === undefined || valor === null) {
    if (obligatorio) {
      throw crearError(`${nombreCampo} es obligatoria.`);
    }

    return null;
  }

  if (typeof valor !== "string") {
    throw crearError(`${nombreCampo} debe ser texto.`);
  }

  const texto = valor.trim();

  if (texto === "" && !obligatorio) {
    return null;
  }

  if (obligatorio && texto.length < LONGITUD_MINIMA_TEXTO) {
    throw crearError(
      `${nombreCampo} debe tener al menos ${LONGITUD_MINIMA_TEXTO} caracteres.`
    );
  }

  if (texto.length > LONGITUD_MAXIMA_TEXTO) {
    throw crearError(
      `${nombreCampo} no puede superar ${LONGITUD_MAXIMA_TEXTO} caracteres.`
    );
  }

  return texto;
}

// Observar equivale a registrar la observacion (RN-08) y solicitar
// la correccion documental al ciudadano: se exigen ambos permisos.
export async function observarSolicitud(auth, idSolicitud, cuerpo) {
  exigirPermisos(
    auth,
    ["OBSERVACION_REGISTRAR", "CORRECCION_SOLICITAR"],
    "No tienes permiso para observar solicitudes."
  );

  const idInstitucion = obtenerInstitucion(auth);
  const id = validarIdPositivo(idSolicitud, "El ID de solicitud");

  validarCuerpo(cuerpo);

  const descripcion = validarTexto(
    cuerpo.descripcion,
    "La descripcion de la observacion",
    { obligatorio: true }
  );

  return await gestionRepository.observarSolicitud({
    idSolicitud: id,
    idUsuarioFuncionario: auth.id_usuario,
    idInstitucion,
    descripcion,
  });
}

// Aprobar y rechazar actualizan el estado y registran el resultado
// de la gestion (RF-10): se exigen ambos permisos.
const PERMISOS_DECISION = [
  "ESTADO_SOLICITUD_ACTUALIZAR",
  "RESULTADO_GESTION_REGISTRAR",
];

export async function aprobarSolicitud(auth, idSolicitud, cuerpo) {
  exigirPermisos(
    auth,
    PERMISOS_DECISION,
    "No tienes permiso para aprobar solicitudes."
  );

  const idInstitucion = obtenerInstitucion(auth);
  const id = validarIdPositivo(idSolicitud, "El ID de solicitud");

  validarCuerpo(cuerpo);

  // El resultado es opcional al aprobar.
  const resultado = validarTexto(cuerpo.resultado, "El resultado", {
    obligatorio: false,
  });

  return await gestionRepository.aprobarSolicitud({
    idSolicitud: id,
    idUsuarioFuncionario: auth.id_usuario,
    idInstitucion,
    resultado,
  });
}

export async function rechazarSolicitud(auth, idSolicitud, cuerpo) {
  exigirPermisos(
    auth,
    PERMISOS_DECISION,
    "No tienes permiso para rechazar solicitudes."
  );

  const idInstitucion = obtenerInstitucion(auth);
  const id = validarIdPositivo(idSolicitud, "El ID de solicitud");

  validarCuerpo(cuerpo);

  // RN-09: el rechazo exige una justificacion registrada.
  const justificacion = validarTexto(
    cuerpo.justificacion,
    "La justificacion del rechazo",
    { obligatorio: true }
  );

  return await gestionRepository.rechazarSolicitud({
    idSolicitud: id,
    idUsuarioFuncionario: auth.id_usuario,
    idInstitucion,
    justificacion,
  });
}
export async function finalizarSolicitud(auth, idSolicitud, cuerpo) {
  exigirPermisos(
    auth,
    PERMISOS_DECISION,
    "No tienes permiso para finalizar solicitudes."
  );

  const idInstitucion = obtenerInstitucion(auth);
  const id = validarIdPositivo(idSolicitud, "El ID de solicitud");

  validarCuerpo(cuerpo);

  const resultado = validarTexto(
    cuerpo.resultado,
    "El detalle o constancia del resultado emitido",
    { obligatorio: true }
  );

  return await gestionRepository.finalizarSolicitud({
    idSolicitud: id,
    idUsuarioFuncionario: auth.id_usuario,
    idInstitucion,
    resultado,
  });
}