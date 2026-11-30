import { pool } from "../../../config/database.js";
import { crearError } from "../comun/atencion.utils.js";

export async function listarOrdenesConPagos({
  alcance,
  idSolicitud = null,
  estado = "",
}) {
  const condiciones = [];
  const valores = [];
  let idx = 1;

  if (alcance.tipo === "CIUDADANO") {
    condiciones.push(`c.id_usuario = $${idx}`);
    valores.push(alcance.idUsuario);
    idx += 1;
  } else if (alcance.tipo === "INSTITUCIONAL") {
    condiciones.push(`t.id_institucion = $${idx}`);
    valores.push(alcance.idInstitucion);
    idx += 1;
  }

  if (idSolicitud !== null) {
    condiciones.push(`oc.id_solicitud = $${idx}`);
    valores.push(idSolicitud);
    idx += 1;
  }

  if (estado && estado.trim() !== "") {
    condiciones.push(`oc.estado = $${idx}`);
    valores.push(estado.trim().toUpperCase());
    idx += 1;
  }

  const whereSql =
    condiciones.length > 0 ? `WHERE ${condiciones.join(" AND ")}` : "";

  const res = await pool.query(
    `
      SELECT
        oc.id_orden,
        oc.id_solicitud,
        oc.numero_orden,
        oc.importe,
        oc.fecha_emision,
        oc.estado,
        s.codigo_solicitud,
        s.estado_actual AS estado_solicitud,
        t.nombre AS nombre_tramite,
        COALESCE(
          (
            SELECT json_agg(
              json_build_object(
                'id_pago', p.id_pago,
                'numero_intento', p.numero_intento,
                'referencia_externa', p.referencia_externa,
                'importe_intentado', p.importe_intentado,
                'fecha_intento', p.fecha_intento,
                'fecha_respuesta', p.fecha_respuesta,
                'estado_pago', p.estado_pago,
                'resultado', p.resultado
              )
              ORDER BY p.numero_intento DESC
            )
            FROM pago p
            WHERE p.id_orden = oc.id_orden
          ),
          '[]'::json
        ) AS intentos_pago
      FROM orden_cobro oc
      INNER JOIN solicitud s ON s.id_solicitud = oc.id_solicitud
      INNER JOIN tramite t ON t.id_tramite = s.id_tramite
      INNER JOIN ciudadano c ON c.id_ciudadano = s.id_ciudadano
      ${whereSql}
      ORDER BY oc.fecha_emision DESC, oc.id_orden DESC;
    `,
    valores
  );

  return res.rows;
}

export async function emitirOrdenCobroTransaccion({
  idSolicitud,
  alcance,
  importeManual = null,
}) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const solRes = await client.query(
      `
        SELECT
          s.id_solicitud,
          s.codigo_solicitud,
          s.estado_actual,
          t.requiere_pago,
          t.costo,
          t.id_institucion,
          c.id_usuario AS id_usuario_ciudadano
        FROM solicitud s
        INNER JOIN tramite t ON t.id_tramite = s.id_tramite
        INNER JOIN ciudadano c ON c.id_ciudadano = s.id_ciudadano
        WHERE s.id_solicitud = $1
        FOR UPDATE OF s;
      `,
      [idSolicitud]
    );

    if (solRes.rowCount === 0) {
      throw crearError("Solicitud no encontrada.", 404);
    }

    const solicitud = solRes.rows[0];

    // Validación de pertenencia / contexto (RN-05)
    if (
      alcance.tipo === "CIUDADANO" &&
      Number(solicitud.id_usuario_ciudadano) !== Number(alcance.idUsuario)
    ) {
      throw crearError("Solicitud no encontrada.", 404);
    }

    if (
      alcance.tipo === "INSTITUCIONAL" &&
      Number(solicitud.id_institucion) !== Number(alcance.idInstitucion)
    ) {
      throw crearError("Solicitud no encontrada.", 404);
    }

    // RN-06: solo trámites con pago requerido y solicitud aprobada pendiente de pago
    if (!solicitud.requiere_pago) {
      throw crearError(
        "El trámite de esta solicitud es gratuito y no requiere orden de cobro (RN-06).",
        409
      );
    }

    if (solicitud.estado_actual !== "PENDIENTE_PAGO") {
      throw crearError(
        `Solo se puede emitir una orden de cobro cuando la solicitud está en estado PENDIENTE_PAGO (estado actual: ${solicitud.estado_actual}).`,
        409
      );
    }

    // Cálculo oficial del importe desde el arancel del trámite
    const costoTramite = Number(solicitud.costo);
    let importeFinal = 0;

    if (Number.isFinite(costoTramite) && costoTramite > 0) {
      importeFinal = costoTramite;
    } else if (alcance.tipo === "INSTITUCIONAL" && importeManual > 0) {
      importeFinal = importeManual;
    } else {
      throw crearError(
        "El trámite no tiene un arancel configurado en el catálogo.",
        409
      );
    }

    const ordenExistente = await client.query(
      `
        SELECT id_orden, numero_orden, estado
        FROM orden_cobro
        WHERE id_solicitud = $1 AND estado IN ('VIGENTE', 'PAGADA')
        LIMIT 1;
      `,
      [idSolicitud]
    );

    if (ordenExistente.rowCount > 0) {
      throw crearError(
        `La solicitud ya tiene una orden activa (${ordenExistente.rows[0].numero_orden}).`,
        409
      );
    }

    const numeroOrden = `OC-${Date.now()}-${idSolicitud}`;

    const insertOrden = await client.query(
      `
        INSERT INTO orden_cobro (
          id_solicitud,
          numero_orden,
          importe,
          fecha_emision,
          estado
        )
        VALUES ($1, $2, $3, NOW(), 'VIGENTE')
        RETURNING *;
      `,
      [idSolicitud, numeroOrden, importeFinal]
    );

    const orden = insertOrden.rows[0];

    await client.query(
      `
        INSERT INTO historial_estado (
          id_solicitud,
          id_usuario,
          estado_anterior,
          estado_nuevo,
          observacion,
          fecha_operacion
        )
        VALUES ($1, $2, 'PENDIENTE_PAGO', 'PENDIENTE_PAGO', $3, NOW());
      `,
      [
        idSolicitud,
        alcance.idUsuario,
        `Orden de cobro emitida: ${numeroOrden} por Bs. ${importeFinal.toFixed(2)}`,
      ]
    );

    await client.query(
      `
        INSERT INTO auditoria (
          id_usuario,
          fecha_hora,
          operacion,
          entidad_afectada,
          id_elemento_afectado,
          detalle
        )
        VALUES ($1, NOW(), 'EMITIR_ORDEN_COBRO', 'orden_cobro', $2, $3);
      `,
      [
        alcance.idUsuario,
        orden.id_orden,
        JSON.stringify({
          id_solicitud: idSolicitud,
          codigo_solicitud: solicitud.codigo_solicitud,
          numero_orden: numeroOrden,
          importe: importeFinal,
        }),
      ]
    );

    await client.query("COMMIT");
    return orden;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function registrarIntentoPagoTransaccion({
  idOrden,
  alcance,
  medioPago = "QR",
  referenciaExterna = "",
  aprobar = true,
  resultadoTexto = "",
}) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const ordenRes = await client.query(
      `
        SELECT
          oc.*,
          s.codigo_solicitud,
          s.estado_actual AS estado_solicitud,
          t.id_institucion,
          c.id_usuario AS id_usuario_ciudadano
        FROM orden_cobro oc
        INNER JOIN solicitud s ON s.id_solicitud = oc.id_solicitud
        INNER JOIN tramite t ON t.id_tramite = s.id_tramite
        INNER JOIN ciudadano c ON c.id_ciudadano = s.id_ciudadano
        WHERE oc.id_orden = $1
        FOR UPDATE OF oc;
      `,
      [idOrden]
    );

    if (ordenRes.rowCount === 0) {
      throw crearError("Orden de cobro no encontrada.", 404);
    }

    const orden = ordenRes.rows[0];

    // Validación de pertenencia / contexto
    if (
      alcance.tipo === "CIUDADANO" &&
      Number(orden.id_usuario_ciudadano) !== Number(alcance.idUsuario)
    ) {
      throw crearError("Orden de cobro no encontrada.", 404);
    }

    if (
      alcance.tipo === "INSTITUCIONAL" &&
      Number(orden.id_institucion) !== Number(alcance.idInstitucion)
    ) {
      throw crearError("Orden de cobro no encontrada.", 404);
    }

    if (orden.estado === "PAGADA") {
      throw crearError("Esta orden de cobro ya se encuentra pagada.", 409);
    }

    if (orden.estado !== "VIGENTE") {
      throw crearError(
        `No se pueden registrar pagos en una orden con estado ${orden.estado}.`,
        409
      );
    }

    const intentoRes = await client.query(
      `
        SELECT COALESCE(MAX(numero_intento), 0)::int + 1 AS siguiente_intento
        FROM pago
        WHERE id_orden = $1;
      `,
      [idOrden]
    );

    const numeroIntento = intentoRes.rows[0].siguiente_intento;
    const estadoPago = aprobar ? "CONFIRMADO" : "RECHAZADO";
    const prefijoMedio =
      medioPago === "EFECTIVO" ? "EFE" : medioPago === "DIGITAL" ? "DIG" : "QR";
    const ref =
      referenciaExterna !== ""
        ? referenciaExterna
        : `${prefijoMedio}-${Date.now()}-${numeroIntento}`;
    const baseResultado = aprobar
      ? `Pago confirmado (${medioPago})`
      : `Pago rechazado (${medioPago})`;
    const resultado = resultadoTexto !== "" ? resultadoTexto : baseResultado;

    // RN-07: cada intento se registra de forma independiente con el importe exacto de la orden
    const pagoInsert = await client.query(
      `
        INSERT INTO pago (
          id_orden,
          numero_intento,
          referencia_externa,
          importe_intentado,
          fecha_intento,
          fecha_respuesta,
          estado_pago,
          resultado
        )
        VALUES ($1, $2, $3, $4, NOW(), NOW(), $5, $6)
        RETURNING *;
      `,
      [idOrden, numeroIntento, ref, orden.importe, estadoPago, resultado]
    );

    const pago = pagoInsert.rows[0];

    if (aprobar) {
      await client.query(
        `UPDATE orden_cobro SET estado = 'PAGADA' WHERE id_orden = $1;`,
        [idOrden]
      );

      await client.query(
        `UPDATE solicitud SET estado_actual = 'EN_EMISION' WHERE id_solicitud = $1;`,
        [orden.id_solicitud]
      );

      await client.query(
        `
          INSERT INTO historial_estado (
            id_solicitud,
            id_usuario,
            estado_anterior,
            estado_nuevo,
            observacion,
            fecha_operacion
          )
          VALUES ($1, $2, $3, 'EN_EMISION', $4, NOW());
        `,
        [
          orden.id_solicitud,
          alcance.idUsuario,
          orden.estado_solicitud,
          `Pago confirmado vía ${medioPago} (${orden.numero_orden} · Ref: ${ref}). Solicitud pasa a emisión.`,
        ]
      );

      // Notificar al ciudadano (CU-17)
      await client.query(
        `
          INSERT INTO notificacion (id_usuario, id_solicitud, tipo, mensaje)
          VALUES ($1, $2, 'PAGO_CONFIRMADO', $3);
        `,
        [
          orden.id_usuario_ciudadano,
          orden.id_solicitud,
          `Se confirmó el pago de la orden ${orden.numero_orden} (Bs. ${Number(
            orden.importe
          ).toFixed(2)}) para tu solicitud ${orden.codigo_solicitud}.`,
        ]
      );

      // Notificar al funcionario asignado activo para que emita el resultado (CU-10)
      const asigRes = await client.query(
        `
          SELECT f.id_usuario
          FROM asignacion_solicitud a
          JOIN funcionario f ON f.id_funcionario = a.id_funcionario
          WHERE a.id_solicitud = $1 AND a.estado = 'ACTIVA'
          LIMIT 1;
        `,
        [orden.id_solicitud]
      );

      if (asigRes.rowCount > 0) {
        await client.query(
          `
            INSERT INTO notificacion (id_usuario, id_solicitud, tipo, mensaje)
            VALUES ($1, $2, 'SOLICITUD_LISTA_EMISION', $3);
          `,
          [
            asigRes.rows[0].id_usuario,
            orden.id_solicitud,
            `La solicitud ${orden.codigo_solicitud} completó su pago y está lista en estado EN_EMISION.`,
          ]
        );
      }
    } else {
      await client.query(
        `UPDATE orden_cobro SET estado = 'VIGENTE' WHERE id_orden = $1;`,
        [idOrden]
      );
    }

    await client.query(
      `
        INSERT INTO auditoria (
          id_usuario,
          fecha_hora,
          operacion,
          entidad_afectada,
          id_elemento_afectado,
          detalle
        )
        VALUES ($1, NOW(), 'REGISTRAR_PAGO', 'pago', $2, $3);
      `,
      [
        alcance.idUsuario,
        pago.id_pago,
        JSON.stringify({
          id_orden: idOrden,
          numero_orden: orden.numero_orden,
          codigo_solicitud: orden.codigo_solicitud,
          numero_intento: numeroIntento,
          medio_pago: medioPago,
          estado_pago: estadoPago,
          referencia_externa: ref,
          importe: Number(pago.importe_intentado),
        }),
      ]
    );

    await client.query("COMMIT");
    return pago;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}