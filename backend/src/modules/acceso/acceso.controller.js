import * as accesoService from "./acceso.service.js";
import {
  NOMBRE_COOKIE_SESION,
  OPCIONES_COOKIE_SESION,
  extraerTokenSesion,
} from "./acceso.cookie.js";

// Manejar errores sin revelar detalles internos.
function responderError(res, error, mensajeGenerico) {
  const statusCode =
    Number.isInteger(error?.statusCode) &&
    error.statusCode >= 400 &&
    error.statusCode <= 599
      ? error.statusCode
      : 500;

  if (statusCode >= 500) {
    console.error("Error en el controlador de acceso:", error.message);
  }

  return res.status(statusCode).json({
    success: false,
    message: statusCode >= 500 ? mensajeGenerico : error.message,
  });
}

function obtenerIpCliente(req) {
  const ipCruda = req.ip || req.socket?.remoteAddress || "127.0.0.1";
  const primeraIp = String(ipCruda)
    .split(",")[0]
    .trim()
    .replace(/^::ffff:/, "");

  return /^[0-9a-fA-F:.]{3,45}$/.test(primeraIp) ? primeraIp : "127.0.0.1";
}

function establecerCookieSesion(res, tokenSesion, fechaExpiracionIso) {
  const fechaExpiracionCookie = new Date(fechaExpiracionIso);

  if (
    Number.isNaN(fechaExpiracionCookie.getTime()) ||
    fechaExpiracionCookie <= new Date()
  ) {
    throw new Error("La fecha de expiracion de la sesion no es valida.");
  }

  res.cookie(NOMBRE_COOKIE_SESION, tokenSesion, {
    ...OPCIONES_COOKIE_SESION,
    expires: fechaExpiracionCookie,
  });
}

// POST: Paso 1 del registro ciudadano (SEGIP + celular).
// No crea cuenta ni emite cookie de sesion todavia.
export async function iniciarRegistroCiudadano(req, res) {
  try {
    const ipOrigen = obtenerIpCliente(req);
    const resultado = await accesoService.iniciarRegistroCiudadano(
      req.body,
      ipOrigen
    );

    return res.status(200).json({
      success: true,
      message: resultado.mensaje,
      data: resultado,
    });
  } catch (error) {
    return responderError(
      res,
      error,
      "No se pudo verificar la identidad con los datos ingresados."
    );
  }
}

// POST: Paso 2 del registro ciudadano (biometría documental -> crear cuenta y sesion).
export async function confirmarRegistroCiudadano(req, res) {
  try {
    const resultado = await accesoService.confirmarRegistroCiudadano({
      id_solicitud: req.body?.id_solicitud,
      archivoBiometrico: req.file,
    });
    const { tokenSesion, ...datosPublicos } = resultado;

    establecerCookieSesion(
      res,
      tokenSesion,
      datosPublicos.sesion.fecha_expiracion
    );

    return res.status(201).json({
      success: true,
      message:
        "Identidad biométrica verificada y cuenta ciudadana activada correctamente.",
      data: datosPublicos,
    });
  } catch (error) {
    return responderError(
      res,
      error,
      "No fue posible confirmar la verificación biométrica."
    );
  }
}

// POST: iniciar sesion tradicional.
export async function iniciarSesion(req, res) {
  try {
    const resultado = await accesoService.iniciarSesion(req.body);
    const { tokenSesion, ...datosPublicos } = resultado;

    establecerCookieSesion(
      res,
      tokenSesion,
      datosPublicos.sesion.fecha_expiracion
    );

    return res.status(200).json({
      success: true,
      message: "Inicio de sesion exitoso.",
      data: datosPublicos,
    });
  } catch (error) {
    return responderError(res, error, "No fue posible iniciar la sesion.");
  }
}

// GET: consultar la sesion autenticada.
export async function obtenerSesion(req, res) {
  try {
    const sesion = req.auth;
    const contextos = await accesoService.listarContextosDisponibles(
      req.tokenSesion
    );

    return res.status(200).json({
      success: true,
      data: {
        usuario: {
          id_usuario: sesion.id_usuario,
          nombre_usuario: sesion.nombre_usuario,
          correo: sesion.correo,
        },
        sesion: {
          id_sesion: sesion.id_sesion,
          id_usuario_rol_activo: sesion.id_usuario_rol_activo,
          fecha_creacion: sesion.fecha_creacion,
          fecha_expiracion: sesion.fecha_expiracion,
          ultima_actividad: sesion.ultima_actividad,
        },
        contextoActivo: sesion.contexto_activo,
        permisos: sesion.permisos,
        contextos,
      },
    });
  } catch (error) {
    return responderError(res, error, "No fue posible consultar la sesion.");
  }
}

// POST: seleccionar un contexto autorizado.
export async function seleccionarContexto(req, res) {
  const tokenSesion = extraerTokenSesion(req.headers.cookie);

  if (!tokenSesion) {
    return res.status(401).json({
      success: false,
      message: "Se requiere una sesion autenticada.",
    });
  }

  try {
    const resultado = await accesoService.seleccionarContexto(
      tokenSesion,
      req.body?.idUsuarioRol
    );

    return res.status(200).json({
      success: true,
      message: "Contexto seleccionado correctamente.",
      data: resultado,
    });
  } catch (error) {
    return responderError(
      res,
      error,
      "No fue posible seleccionar el contexto."
    );
  }
}

// POST: cerrar sesion (idempotente).
export async function cerrarSesion(req, res) {
  const tokenSesion = extraerTokenSesion(req.headers.cookie);

  try {
    if (tokenSesion) {
      await accesoService.cerrarSesion(tokenSesion);
    }

    res.clearCookie(NOMBRE_COOKIE_SESION, OPCIONES_COOKIE_SESION);

    return res.status(200).json({
      success: true,
      message: "Sesion cerrada correctamente.",
    });
  } catch (error) {
    res.clearCookie(NOMBRE_COOKIE_SESION, OPCIONES_COOKIE_SESION);

    return responderError(res, error, "No fue posible cerrar la sesion.");
  }
}

// POST: Paso 1 Ciudadania Digital (valida padron + envia OTP 2FA por SMS).
export async function iniciarCiudadaniaDigital(req, res) {
  try {
    const ipOrigen = obtenerIpCliente(req);
    const resultado =
      await accesoService.iniciarAutenticacionCiudadaniaDigital(
        req.body,
        ipOrigen
      );

    return res.status(200).json({
      success: true,
      message: resultado.mensaje,
      data: resultado,
    });
  } catch (error) {
    return responderError(
      res,
      error,
      "No fue posible verificar la identidad con Ciudadania Digital."
    );
  }
}

// POST: Paso 2 Ciudadania Digital (confirma OTP 2FA, alta JIT si aplica y emite cookie).
export async function confirmarCiudadaniaDigital(req, res) {
  try {
    const resultado =
      await accesoService.confirmarAutenticacionCiudadaniaDigital(req.body);
    const { tokenSesion, ...datosPublicos } = resultado;

    establecerCookieSesion(
      res,
      tokenSesion,
      datosPublicos.sesion.fecha_expiracion
    );

    return res.status(200).json({
      success: true,
      message: "Autenticacion con Ciudadania Digital verificada.",
      data: datosPublicos,
    });
  } catch (error) {
    return responderError(
      res,
      error,
      "No fue posible confirmar el codigo de verificacion."
    );
  }
}