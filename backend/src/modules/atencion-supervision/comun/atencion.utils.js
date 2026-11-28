// Utilidades compartidas por los submodulos de atencion y supervision.

export function crearError(mensaje, statusCode = 400) {
  const error = new Error(mensaje);
  error.statusCode = statusCode;
  return error;
}

export function tienePermiso(permisos, nombre) {
  return (
    Array.isArray(permisos) &&
    permisos.some((permiso) => permiso.nombre === nombre)
  );
}

export function validarIdPositivo(valor, nombreCampo) {
  if (typeof valor !== "string" && typeof valor !== "number") {
    throw crearError(`${nombreCampo} debe ser un identificador valido.`);
  }

  if (typeof valor === "string" && valor.trim() === "") {
    throw crearError(`${nombreCampo} es obligatorio.`);
  }

  const id = Number(valor);

  if (!Number.isSafeInteger(id) || id <= 0) {
    throw crearError(`${nombreCampo} debe ser un entero positivo.`);
  }

  return id;
}

// Responder errores sin exponer detalles internos.
export function responderError(res, error, mensajeGenerico) {
  const statusCode = error.statusCode || 500;

  if (statusCode >= 500) {
    console.error(`${mensajeGenerico}:`, error.message);
  }

  return res.status(statusCode).json({
    success: false,
    message: statusCode >= 500 ? mensajeGenerico : error.message,
  });
}
