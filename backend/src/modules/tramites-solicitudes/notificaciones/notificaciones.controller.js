import * as repository from "./notificaciones.repository.js";

function responderError(res, error) {
  const status = error.statusCode || 500;

  if (status >= 500) {
    console.error("Error en notificaciones:", error.message);
  }

  return res.status(status).json({
    success: false,
    message:
      status >= 500
        ? "No fue posible procesar las notificaciones."
        : error.message,
  });
}

function errorValidacion(mensaje) {
  const error = new Error(mensaje);
  error.statusCode = 400;
  return error;
}

export async function listar(req, res) {
  try {
    const limite = req.query.limite === undefined ? 30 : Number(req.query.limite);

    if (!Number.isInteger(limite) || limite < 1 || limite > 100) {
      throw errorValidacion("El limite debe ser un entero entre 1 y 100.");
    }

    const soloNoLeidas = req.query.soloNoLeidas === "true";

    const data = await repository.listarNotificaciones(
      req.auth.id_usuario,
      { limite, soloNoLeidas }
    );

    return res.status(200).json({ success: true, data });
  } catch (error) {
    return responderError(res, error);
  }
}

export async function marcarLeida(req, res) {
  try {
    const idNotificacion = Number(req.params.idNotificacion);

    if (!Number.isSafeInteger(idNotificacion) || idNotificacion <= 0) {
      throw errorValidacion("La notificacion indicada no es valida.");
    }

    const data = await repository.marcarLeida(
      req.auth.id_usuario,
      idNotificacion
    );

    if (!data) {
      return res.status(404).json({
        success: false,
        message: "Notificacion no encontrada.",
      });
    }

    return res.status(200).json({ success: true, data });
  } catch (error) {
    return responderError(res, error);
  }
}

export async function marcarTodasLeidas(req, res) {
  try {
    const marcadas = await repository.marcarTodasLeidas(req.auth.id_usuario);

    return res.status(200).json({ success: true, data: { marcadas } });
  } catch (error) {
    return responderError(res, error);
  }
}
