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
    console.error(
      "Error en el controlador de acceso:",
      error.message
    );
  }

  return res.status(statusCode).json({
    success: false,
    message:
      statusCode >= 500
        ? mensajeGenerico
        : error.message,
  });
}

// POST: iniciar sesion.
export async function iniciarSesion(req, res) {
  try {
    const resultado = await accesoService.iniciarSesion(
      req.body
    );

    const {
      tokenSesion,
      ...datosPublicos
    } = resultado;

    // El token se entrega exclusivamente mediante cookie HttpOnly.
    const fechaExpiracionCookie = new Date(
      datosPublicos.sesion.fecha_expiracion
    );

    if (
      Number.isNaN(fechaExpiracionCookie.getTime()) ||
      fechaExpiracionCookie <= new Date()
    ) {
      throw new Error(
        "La fecha de expiracion de la sesion no es valida."
      );
    }

    res.cookie(
      NOMBRE_COOKIE_SESION,
      tokenSesion,
      {
        ...OPCIONES_COOKIE_SESION,
        expires: fechaExpiracionCookie,
      }
    );

    return res.status(200).json({
      success: true,
      message: "Inicio de sesion exitoso.",
      data: datosPublicos,
    });

  } catch (error) {
    return responderError(
      res,
      error,
      "No fue posible iniciar la sesion."
    );
  }
}

// GET: consultar la sesion autenticada.
// Puede existir una sesion valida sin contexto seleccionado.
export async function obtenerSesion(req, res) {
  try {
    const sesion = req.auth;

    // Recuperar los contextos autorizados para reconstruir
    // la interfaz despues de actualizar el navegador.
    const contextos =
      await accesoService.listarContextosDisponibles(req.tokenSesion);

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
          id_usuario_rol_activo:
            sesion.id_usuario_rol_activo,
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
    return responderError(
      res,
      error,
      "No fue posible consultar la sesion."
    );
  }
}
// POST: seleccionar un contexto autorizado.
export async function seleccionarContexto(req, res) {
  const tokenSesion = extraerTokenSesion(
    req.headers.cookie
  );

  if (!tokenSesion) {
    return res.status(401).json({
      success: false,
      message: "Se requiere una sesion autenticada.",
    });
  }

  try {
    const resultado =
      await accesoService.seleccionarContexto(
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

// POST: cerrar sesion.
// El cierre es idempotente: tambien limpia una cookie caducada.
export async function cerrarSesion(req, res) {
  const tokenSesion = extraerTokenSesion(
    req.headers.cookie
  );

  try {
    if (tokenSesion) {
      await accesoService.cerrarSesion(tokenSesion);
    }

    res.clearCookie(
      NOMBRE_COOKIE_SESION,
      OPCIONES_COOKIE_SESION
    );

    return res.status(200).json({
      success: true,
      message: "Sesion cerrada correctamente.",
    });

  } catch (error) {
    res.clearCookie(
      NOMBRE_COOKIE_SESION,
      OPCIONES_COOKIE_SESION
    );

    return responderError(
      res,
      error,
      "No fue posible cerrar la sesion."
    );
  }
}
// POST: registro ciudadano con contrastacion SEGIP (CU-02).
export async function registrarCiudadano(req, res) {
  try {
    const resultado = await accesoService.registrarCiudadano(req.body);
    const { tokenSesion, ...datosPublicos } = resultado;

    const fechaExpiracionCookie = new Date(
      datosPublicos.sesion.fecha_expiracion
    );

    res.cookie(NOMBRE_COOKIE_SESION, tokenSesion, {
      ...OPCIONES_COOKIE_SESION,
      expires: fechaExpiracionCookie,
    });

    return res.status(201).json({
      success: true,
      message: "Identidad verificada con SEGIP y cuenta registrada correctamente.",
      data: datosPublicos,
    });
  } catch (error) {
    return responderError(
      res,
      error,
      "No fue posible completar el registro ciudadano."
    );
  }
}

// POST: autenticacion alternativa mediante Ciudadania Digital (CU-04).
export async function iniciarSesionCiudadaniaDigital(req, res) {
  try {
    const resultado =
      await accesoService.iniciarSesionCiudadaniaDigital(req.body);

    const { tokenSesion, ...datosPublicos } = resultado;

    const fechaExpiracionCookie = new Date(
      datosPublicos.sesion.fecha_expiracion
    );

    res.cookie(NOMBRE_COOKIE_SESION, tokenSesion, {
      ...OPCIONES_COOKIE_SESION,
      expires: fechaExpiracionCookie,
    });

    return res.status(200).json({
      success: true,
      message: "Autenticacion con Ciudadania Digital exitosa.",
      data: datosPublicos,
    });
  } catch (error) {
    return responderError(
      res,
      error,
      "No fue posible autenticar con Ciudadania Digital."
    );
  }
}