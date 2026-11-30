import { pool } from "../../../config/database.js";
import { crearError } from "../comun/atencion.utils.js";

// ============================================================
// Utilidades internas
// ============================================================

// Ejecuta el trabajo dentro de una transaccion. Si algo falla,
// se revierte todo y el error sube al servicio.
async function enTransaccion(trabajo) {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");
    const resultado = await trabajo(client);
    await client.query("COMMIT");
    return resultado;
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch (errorRollback) {
      console.error("Error al revertir la transaccion:", errorRollback.message);
    }

    throw error;
  } finally {
    client.release();
  }
}

// Comprobaciones comunes de una actuacion del funcionario:
//   1. La solicitud existe y es de la institucion del contexto (RN-05).
//      Si no, se responde 404 para no revelar su existencia.
//   2. El usuario es un funcionario activo.
//   3. Ese funcionario tiene la asignacion vigente de la solicitud.
//   4. La solicitud esta EN_REVISION (unica transicion de salida del
//      funcionario segun el ciclo de vida del informe v1.3).
// Bloquea la fila de la solicitud hasta el final de la transaccion.
async function obtenerSolicitudAtendible(
  client,
  { idSolicitud, idUsuarioFuncionario, idInstitucion, accion,estadoEsperado = "EN_REVISION" }
) {
  const solicitud = (
    await client.query(
      `
        SELECT
          s.id_solicitud,
          s.codigo_solicitud,
          s.estado_actual,
          t.requiere_pago,
          c.id_usuario AS id_usuario_ciudadano
        FROM solicitud s
        INNER JOIN tramite t
          ON t.id_tramite = s.id_tramite
        INNER JOIN ciudadano c
          ON c.id_ciudadano = s.id_ciudadano
        WHERE s.id_solicitud = $1
          AND t.id_institucion = $2
        FOR UPDATE OF s;
      `,
      [idSolicitud, idInstitucion]
    )
  ).rows[0];

  if (!solicitud) {
    throw crearError("Solicitud no encontrada.", 404);
  }

  const funcionario = (
    await client.query(
      `
        SELECT id_funcionario
        FROM funcionario
        WHERE id_usuario = $1
          AND estado = 'ACTIVO';
      `,
      [idUsuarioFuncionario]
    )
  ).rows[0];

  if (!funcionario) {
    throw crearError(
      "Tu usuario no tiene un perfil de funcionario activo.",
      403
    );
  }

  const asignacion = (
    await client.query(
      `
        SELECT id_asignacion
        FROM asignacion_solicitud
        WHERE id_solicitud = $1
          AND id_funcionario = $2
          AND estado = 'ACTIVA';
      `,
      [idSolicitud, funcionario.id_funcionario]
    )
  ).rows[0];

  if (!asignacion) {
    throw crearError("La solicitud no esta asignada a ti.", 403);
  }

  if (solicitud.estado_actual !== estadoEsperado) {
    const etiqueta =
      estadoEsperado === "EN_EMISION" ? "en emisión" : "en revisión";
    throw crearError(
      `Solo se puede ${accion} una solicitud que está ${etiqueta}.`,
      409
    );
  }
  return solicitud;
}
// ============================================================
// Emitir resultado y finalizar (EN_EMISION -> FINALIZADA)
// ============================================================

export async function finalizarSolicitud({
  idSolicitud,
  idUsuarioFuncionario,
  idInstitucion,
  resultado,
}) {
  return await enTransaccion(async (client) => {
    const solicitud = await obtenerSolicitudAtendible(client, {
      idSolicitud,
      idUsuarioFuncionario,
      idInstitucion,
      accion: "finalizar",
      estadoEsperado: "EN_EMISION",
    });

    await cambiarEstado(client, idSolicitud, "FINALIZADA");

    const historial = await registrarHistorial(client, {
      idSolicitud,
      idUsuario: idUsuarioFuncionario,
      estadoAnterior: "EN_EMISION",
      estadoNuevo: "FINALIZADA",
      observacion: resultado,
    });

    await notificarCiudadano(client, {
      idUsuarioCiudadano: solicitud.id_usuario_ciudadano,
      idSolicitud,
      tipo: "SOLICITUD_FINALIZADA",
      mensaje:
        `Tu solicitud ${solicitud.codigo_solicitud} ha finalizado. ` +
        `Resultado emitido: ${resultado}`,
    });

    await registrarAuditoria(client, {
      idUsuario: idUsuarioFuncionario,
      operacion: "FINALIZAR_SOLICITUD",
      idSolicitud,
      detalle: {
        codigo_solicitud: solicitud.codigo_solicitud,
        estado_anterior: "EN_EMISION",
        estado_nuevo: "FINALIZADA",
        id_historial: historial.id_historial,
      },
    });

    return {
      id_solicitud: idSolicitud,
      codigo_solicitud: solicitud.codigo_solicitud,
      estado_anterior: "EN_EMISION",
      estado_nuevo: "FINALIZADA",
      id_historial: historial.id_historial,
      fecha_operacion: historial.fecha_operacion,
    };
  });
}
async function cambiarEstado(client, idSolicitud, estadoNuevo) {
  await client.query(
    `
      UPDATE solicitud
      SET estado_actual = $2
      WHERE id_solicitud = $1;
    `,
    [idSolicitud, estadoNuevo]
  );
}

// RN-10: usuario, fecha, estado anterior y estado nuevo.
async function registrarHistorial(
  client,
  { idSolicitud, idUsuario, estadoAnterior, estadoNuevo, observacion }
) {
  return (
    await client.query(
      `
        INSERT INTO historial_estado
          (id_solicitud, id_usuario, estado_anterior,
           estado_nuevo, observacion)
        VALUES ($1, $2, $3, $4, $5)
        RETURNING id_historial, fecha_operacion;
      `,
      [idSolicitud, idUsuario, estadoAnterior, estadoNuevo, observacion]
    )
  ).rows[0];
}

// La notificacion queda PENDIENTE: todavia no hay envio real.
async function notificarCiudadano(
  client,
  { idUsuarioCiudadano, idSolicitud, tipo, mensaje }
) {
  await client.query(
    `
      INSERT INTO notificacion
        (id_usuario, id_solicitud, tipo, mensaje)
      VALUES ($1, $2, $3, $4);
    `,
    [idUsuarioCiudadano, idSolicitud, tipo, mensaje]
  );
}

// RN-15: la auditoria solo recibe inserciones.
async function registrarAuditoria(
  client,
  { idUsuario, operacion, idSolicitud, detalle }
) {
  await client.query(
    `
      INSERT INTO auditoria
        (id_usuario, operacion, entidad_afectada,
         id_elemento_afectado, detalle)
      VALUES ($1, $2, 'solicitud', $3, $4);
    `,
    [idUsuario, operacion, idSolicitud, JSON.stringify(detalle)]
  );
}

// ============================================================
// Observar y solicitar correccion (EN_REVISION -> OBSERVADA)
// ============================================================

export async function observarSolicitud({
  idSolicitud,
  idUsuarioFuncionario,
  idInstitucion,
  descripcion,
}) {
  return await enTransaccion(async (client) => {
    const solicitud = await obtenerSolicitudAtendible(client, {
      idSolicitud,
      idUsuarioFuncionario,
      idInstitucion,
      accion: "observar",
    });

    await cambiarEstado(client, idSolicitud, "OBSERVADA");

    // RN-08: descripcion, responsable y fecha.
    const historial = await registrarHistorial(client, {
      idSolicitud,
      idUsuario: idUsuarioFuncionario,
      estadoAnterior: "EN_REVISION",
      estadoNuevo: "OBSERVADA",
      observacion: descripcion,
    });

    await notificarCiudadano(client, {
      idUsuarioCiudadano: solicitud.id_usuario_ciudadano,
      idSolicitud,
      tipo: "SOLICITUD_OBSERVADA",
      mensaje:
        `Tu solicitud ${solicitud.codigo_solicitud} fue observada. ` +
        `Debes corregirla: ${descripcion}`,
    });

    await registrarAuditoria(client, {
      idUsuario: idUsuarioFuncionario,
      operacion: "OBSERVAR_SOLICITUD",
      idSolicitud,
      detalle: {
        codigo_solicitud: solicitud.codigo_solicitud,
        estado_anterior: "EN_REVISION",
        estado_nuevo: "OBSERVADA",
        id_historial: historial.id_historial,
      },
    });

    return {
      id_solicitud: idSolicitud,
      codigo_solicitud: solicitud.codigo_solicitud,
      estado_anterior: "EN_REVISION",
      estado_nuevo: "OBSERVADA",
      id_historial: historial.id_historial,
      fecha_operacion: historial.fecha_operacion,
    };
  });
}

// ============================================================
// Aprobar (EN_REVISION -> APROBADA -> PENDIENTE_PAGO | EN_EMISION)
// ============================================================

export async function aprobarSolicitud({
  idSolicitud,
  idUsuarioFuncionario,
  idInstitucion,
  resultado,
}) {
  return await enTransaccion(async (client) => {
    const solicitud = await obtenerSolicitudAtendible(client, {
      idSolicitud,
      idUsuarioFuncionario,
      idInstitucion,
      accion: "aprobar",
    });

    // RN-06: con pago, queda pendiente; sin pago, pasa a emision.
    const estadoFinal = solicitud.requiere_pago
      ? "PENDIENTE_PAGO"
      : "EN_EMISION";

    await cambiarEstado(client, idSolicitud, estadoFinal);

    // RN-10: se conservan los dos cambios de estado.
    const historialAprobacion = await registrarHistorial(client, {
      idSolicitud,
      idUsuario: idUsuarioFuncionario,
      estadoAnterior: "EN_REVISION",
      estadoNuevo: "APROBADA",
      observacion: resultado || "Solicitud aprobada por el funcionario.",
    });

    const historialAutomatico = await registrarHistorial(client, {
      idSolicitud,
      idUsuario: idUsuarioFuncionario,
      estadoAnterior: "APROBADA",
      estadoNuevo: estadoFinal,
      observacion: solicitud.requiere_pago
        ? "Transicion automatica: el tramite requiere pago (RN-06)."
        : "Transicion automatica: el tramite no requiere pago.",
    });

    await notificarCiudadano(client, {
      idUsuarioCiudadano: solicitud.id_usuario_ciudadano,
      idSolicitud,
      tipo: "SOLICITUD_APROBADA",
      mensaje: solicitud.requiere_pago
        ? `Tu solicitud ${solicitud.codigo_solicitud} fue aprobada. ` +
          "Para continuar debes generar la orden de cobro y realizar el pago."
        : `Tu solicitud ${solicitud.codigo_solicitud} fue aprobada y ` +
          "esta en proceso de emision del resultado.",
    });

    await registrarAuditoria(client, {
      idUsuario: idUsuarioFuncionario,
      operacion: "APROBAR_SOLICITUD",
      idSolicitud,
      detalle: {
        codigo_solicitud: solicitud.codigo_solicitud,
        estado_anterior: "EN_REVISION",
        estado_nuevo: estadoFinal,
        requiere_pago: solicitud.requiere_pago,
        id_historial_aprobacion: historialAprobacion.id_historial,
        id_historial_automatico: historialAutomatico.id_historial,
      },
    });

    return {
      id_solicitud: idSolicitud,
      codigo_solicitud: solicitud.codigo_solicitud,
      estado_anterior: "EN_REVISION",
      estado_nuevo: estadoFinal,
      requiere_pago: solicitud.requiere_pago,
      fecha_operacion: historialAprobacion.fecha_operacion,
    };
  });
}

// ============================================================
// Rechazar (EN_REVISION -> RECHAZADA), con justificacion (RN-09)
// ============================================================

export async function rechazarSolicitud({
  idSolicitud,
  idUsuarioFuncionario,
  idInstitucion,
  justificacion,
}) {
  return await enTransaccion(async (client) => {
    const solicitud = await obtenerSolicitudAtendible(client, {
      idSolicitud,
      idUsuarioFuncionario,
      idInstitucion,
      accion: "rechazar",
    });

    await cambiarEstado(client, idSolicitud, "RECHAZADA");

    const historial = await registrarHistorial(client, {
      idSolicitud,
      idUsuario: idUsuarioFuncionario,
      estadoAnterior: "EN_REVISION",
      estadoNuevo: "RECHAZADA",
      observacion: justificacion,
    });

    await notificarCiudadano(client, {
      idUsuarioCiudadano: solicitud.id_usuario_ciudadano,
      idSolicitud,
      tipo: "SOLICITUD_RECHAZADA",
      mensaje:
        `Tu solicitud ${solicitud.codigo_solicitud} fue rechazada. ` +
        `Motivo: ${justificacion}`,
    });

    await registrarAuditoria(client, {
      idUsuario: idUsuarioFuncionario,
      operacion: "RECHAZAR_SOLICITUD",
      idSolicitud,
      detalle: {
        codigo_solicitud: solicitud.codigo_solicitud,
        estado_anterior: "EN_REVISION",
        estado_nuevo: "RECHAZADA",
        id_historial: historial.id_historial,
      },
    });

    return {
      id_solicitud: idSolicitud,
      codigo_solicitud: solicitud.codigo_solicitud,
      estado_anterior: "EN_REVISION",
      estado_nuevo: "RECHAZADA",
      id_historial: historial.id_historial,
      fecha_operacion: historial.fecha_operacion,
    };
  });
}
