import * as adminService from "./administracion.service.js";

function responderError(res, error, mensajeGenerico) {
  const statusCode =
    Number.isInteger(error?.statusCode) &&
    error.statusCode >= 400 &&
    error.statusCode < 600
      ? error.statusCode
      : 500;

  if (statusCode >= 500) {
    console.error(`${mensajeGenerico}:`, error.message);
  }

  return res.status(statusCode).json({
    success: false,
    message: statusCode >= 500 ? mensajeGenerico : error.message,
  });
}

export async function listarInstituciones(req, res) {
  try {
    const data = await adminService.listarInstituciones(req.auth);
    return res.status(200).json({ success: true, data });
  } catch (error) {
    return responderError(res, error, "Error al listar instituciones.");
  }
}

export async function crearInstitucion(req, res) {
  try {
    const data = await adminService.crearInstitucion(req.auth, req.body);
    return res.status(201).json({ success: true, data });
  } catch (error) {
    return responderError(res, error, "Error al crear la institucion.");
  }
}

export async function actualizarEstadoInstitucion(req, res) {
  try {
    const data = await adminService.actualizarEstadoInstitucion(
      req.auth,
      req.params.idInstitucion,
      req.body
    );
    return res.status(200).json({ success: true, data });
  } catch (error) {
    return responderError(
      res,
      error,
      "Error al actualizar el estado de la institucion."
    );
  }
}

export async function listarUnidades(req, res) {
  try {
    const data = await adminService.listarUnidades(req.auth, req.query);
    return res.status(200).json({ success: true, data });
  } catch (error) {
    return responderError(res, error, "Error al listar unidades.");
  }
}

export async function crearUnidad(req, res) {
  try {
    const data = await adminService.crearUnidad(req.auth, req.body);
    return res.status(201).json({ success: true, data });
  } catch (error) {
    return responderError(res, error, "Error al crear la unidad.");
  }
}

export async function actualizarEstadoUnidad(req, res) {
  try {
    const data = await adminService.actualizarEstadoUnidad(
      req.auth,
      req.params.idUnidad,
      req.body
    );
    return res.status(200).json({ success: true, data });
  } catch (error) {
    return responderError(
      res,
      error,
      "Error al actualizar el estado de la unidad."
    );
  }
}

export async function listarTramites(req, res) {
  try {
    const data = await adminService.listarTramites(req.auth, req.query);
    return res.status(200).json({ success: true, data });
  } catch (error) {
    return responderError(res, error, "Error al listar tramites.");
  }
}

export async function crearTramite(req, res) {
  try {
    const data = await adminService.crearTramite(req.auth, req.body);
    return res.status(201).json({ success: true, data });
  } catch (error) {
    return responderError(res, error, "Error al crear el tramite.");
  }
}

export async function actualizarEstadoTramite(req, res) {
  try {
    const data = await adminService.actualizarEstadoTramite(
      req.auth,
      req.params.idTramite,
      req.body
    );
    return res.status(200).json({ success: true, data });
  } catch (error) {
    return responderError(
      res,
      error,
      "Error al actualizar el estado del tramite."
    );
  }
}

export async function listarRoles(req, res) {
  try {
    const data = await adminService.listarRoles(req.auth);
    return res.status(200).json({ success: true, data });
  } catch (error) {
    return responderError(res, error, "Error al listar roles.");
  }
}

export async function listarUsuarios(req, res) {
  try {
    const data = await adminService.listarUsuarios(req.auth);
    return res.status(200).json({ success: true, data });
  } catch (error) {
    return responderError(res, error, "Error al listar usuarios.");
  }
}

export async function crearUsuario(req, res) {
  try {
    const data = await adminService.crearUsuario(req.auth, req.body);
    return res.status(201).json({ success: true, data });
  } catch (error) {
    return responderError(res, error, "Error al crear el usuario.");
  }
}

export async function asignarRolUsuario(req, res) {
  try {
    const data = await adminService.asignarRolUsuario(
      req.auth,
      req.params.idUsuario,
      req.body
    );
    return res.status(201).json({ success: true, data });
  } catch (error) {
    return responderError(res, error, "Error al asignar el rol al usuario.");
  }
}

export async function revocarRolUsuario(req, res) {
  try {
    const data = await adminService.revocarRolUsuario(
      req.auth,
      req.params.idUsuarioRol
    );
    return res.status(200).json({ success: true, data });
  } catch (error) {
    return responderError(res, error, "Error al revocar el rol del usuario.");
  }
}

export async function actualizarEstadoUsuario(req, res) {
  try {
    const data = await adminService.actualizarEstadoUsuario(
      req.auth,
      req.params.idUsuario,
      req.body
    );
    return res.status(200).json({ success: true, data });
  } catch (error) {
    return responderError(
      res,
      error,
      "Error al actualizar el estado del usuario."
    );
  }
}