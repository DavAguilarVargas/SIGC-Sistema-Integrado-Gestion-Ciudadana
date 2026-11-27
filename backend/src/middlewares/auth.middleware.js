import { validarSesion } from "../modules/acceso/acceso.service.js";

import {
  NOMBRE_COOKIE_SESION,
  OPCIONES_COOKIE_SESION,
  extraerTokenSesion,
} from "../modules/acceso/acceso.cookie.js";

// Validar el origen de las solicitudes que modifican estado.
// Se utiliza el mismo origen configurado para el frontend.
const ORIGEN_FRONTEND = new URL(
  process.env.FRONTEND_ORIGIN || "http://localhost:5173"
).origin;

export function validarOrigen(req, res, next) {
  const origen = req.get("origin");

  if (!origen || origen !== ORIGEN_FRONTEND) {
    return res.status(403).json({
      success: false,
      message: "Origen de solicitud no autorizado.",
    });
  }

  return next();
}

// Comprobar la cookie y validar la sesion en PostgreSQL.
export async function autenticarSesion(req, res, next) {
  const tokenSesion = extraerTokenSesion(
    req.headers.cookie
  );

  if (!tokenSesion) {
    res.clearCookie(
      NOMBRE_COOKIE_SESION,
      OPCIONES_COOKIE_SESION
    );

    return res.status(401).json({
      success: false,
      message: "Se requiere una sesion autenticada.",
    });
  }

  try {
    const sesion = await validarSesion(tokenSesion);

    if (!sesion) {
      res.clearCookie(
        NOMBRE_COOKIE_SESION,
        OPCIONES_COOKIE_SESION
      );

      return res.status(401).json({
        success: false,
        message: "La sesion no es valida o ha expirado.",
      });
    }

    req.auth = sesion;
    req.tokenSesion = tokenSesion;

    return next();

  } catch (error) {
    console.error(
      "Error al autenticar la sesion:",
      error.message
    );

    return res.status(500).json({
      success: false,
      message: "No fue posible validar la sesion.",
    });
  }
}

// Verificar que exista un contexto activo y que tenga
// el permiso solicitado.
export function autorizarPermiso(nombrePermiso) {
  if (
    typeof nombrePermiso !== "string" ||
    nombrePermiso.trim() === ""
  ) {
    throw new Error(
      "El nombre del permiso debe ser un texto valido."
    );
  }

  return function (req, res, next) {
    if (!req.auth) {
      return res.status(401).json({
        success: false,
        message: "Se requiere una sesion autenticada.",
      });
    }

    if (
      req.auth.id_usuario_rol_activo === null ||
      !req.auth.contexto_activo
    ) {
      return res.status(403).json({
        success: false,
        message: "Debes seleccionar un contexto de acceso.",
      });
    }

    const permisos = Array.isArray(req.auth.permisos)
      ? req.auth.permisos
      : [];

    const autorizado = permisos.some(
      (permiso) => permiso.nombre === nombrePermiso
    );

    if (!autorizado) {
      return res.status(403).json({
        success: false,
        message: "No tienes permiso para realizar esta operacion.",
      });
    }

    return next();
  };
}