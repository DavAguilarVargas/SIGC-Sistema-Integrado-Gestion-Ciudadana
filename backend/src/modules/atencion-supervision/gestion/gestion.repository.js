import { pool } from "../../../config/database.js";
import { crearError } from "../comun/atencion.utils.js";

// Observar una solicitud y pedir la correccion al ciudadano.
//
// Ciclo de vida (informe v1.3): EN_REVISION -> OBSERVADA, a cargo del
// funcionario. Todo ocurre en una sola transaccion: cambio de estado,
// historial (RN-08, RN-10), notificacion al ciudadano y auditoria.
export async function observarSolicitud({
  idSolicitud,
  idUsuarioFuncionario,
  idInstitucion,
  descripcion,
}) {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    // 1. Bloquear la solicitud. Si no existe o es de otra institucion,
    //    se responde 404 para no revelar su existencia (RN-05).
    const solicitud = (
      await client.query(
        `
          SELECT
            s.id_solicitud,
            s.codigo_solicitud,
            s.estado_actual,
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

    // 2. El usuario debe ser un funcionario activo.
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

    // 3. Solo atiende quien tiene la asignacion vigente.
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

    // 4. Transicion permitida: solo desde EN_REVISION.
    if (solicitud.estado_actual !== "EN_REVISION") {
      throw crearError(
        "Solo se puede observar una solicitud que esta en revision.",
        409
      );
    }

    // 5. Cambiar el estado.
    await client.query(
      `
        UPDATE solicitud
        SET estado_actual = 'OBSERVADA'
        WHERE id_solicitud = $1;
      `,
      [idSolicitud]
    );

    // 6. Historial: descripcion, responsable y fecha (RN-08, RN-10).
    const historial = (
      await client.query(
        `
          INSERT INTO historial_estado
            (id_solicitud, id_usuario, estado_anterior,
             estado_nuevo, observacion)
          VALUES ($1, $2, 'EN_REVISION', 'OBSERVADA', $3)
          RETURNING id_historial, fecha_operacion;
        `,
        [idSolicitud, idUsuarioFuncionario, descripcion]
      )
    ).rows[0];

    // 7. Notificar al ciudadano. Queda PENDIENTE: no hay envio real.
    await client.query(
      `
        INSERT INTO notificacion
          (id_usuario, id_solicitud, tipo, mensaje)
        VALUES ($1, $2, 'SOLICITUD_OBSERVADA', $3);
      `,
      [
        solicitud.id_usuario_ciudadano,
        idSolicitud,
        `Tu solicitud ${solicitud.codigo_solicitud} fue observada. ` +
          `Debes corregirla: ${descripcion}`,
      ]
    );

    // 8. Auditoria (RN-15: solo se inserta).
    await client.query(
      `
        INSERT INTO auditoria
          (id_usuario, operacion, entidad_afectada,
           id_elemento_afectado, detalle)
        VALUES ($1, 'OBSERVAR_SOLICITUD', 'solicitud', $2, $3);
      `,
      [
        idUsuarioFuncionario,
        idSolicitud,
        JSON.stringify({
          codigo_solicitud: solicitud.codigo_solicitud,
          estado_anterior: "EN_REVISION",
          estado_nuevo: "OBSERVADA",
          id_historial: historial.id_historial,
        }),
      ]
    );

    await client.query("COMMIT");

    return {
      id_solicitud: idSolicitud,
      codigo_solicitud: solicitud.codigo_solicitud,
      estado_anterior: "EN_REVISION",
      estado_nuevo: "OBSERVADA",
      id_historial: historial.id_historial,
      fecha_operacion: historial.fecha_operacion,
    };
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
