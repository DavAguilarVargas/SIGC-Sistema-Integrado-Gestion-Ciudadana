import { pool } from "../../../config/database.js";

export async function listarOrdenesConPagos({ idInstitucion = null, estado = "" }) {
  const condiciones = [];
  const valores = [];
  let idx = 1;

  if (idInstitucion !== null && idInstitucion !== undefined) {
    condiciones.push(`t.id_institucion = $${idx}`);
    valores.push(idInstitucion);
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
      ${whereSql}
      ORDER BY oc.fecha_emision DESC, oc.id_orden DESC;
    `,
    valores
  );

  return res.rows;
}

export async function emitirOrdenCobroTransaccion({
  idSolicitud,
  importe,
  idUsuario,
}) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const solRes = await client.query(
      `
        SELECT id_solicitud, codigo_solicitud, estado_actual
        FROM solicitud
        WHERE id_solicitud = $1
        FOR UPDATE;
      `,
      [idSolicitud]
    );

    if (solRes.rowCount === 0) {
      const err = new Error("La solicitud indicada no existe.");
      err.status = 404;
      throw err;
    }

    const solicitud = solRes.rows[0];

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
      const err = new Error(
        `La solicitud ya tiene una orden activa (${ordenExistente.rows[0].numero_orden}).`
      );
      err.status = 409;
      throw err;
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
      [idSolicitud, numeroOrden, importe]
    );

    const orden = insertOrden.rows[0];

    await client.query(
      `
        UPDATE solicitud
        SET estado_actual = 'PENDIENTE_PAGO'
        WHERE id_solicitud = $1;
      `,
      [idSolicitud]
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
        VALUES ($1, $2, $3, 'PENDIENTE_PAGO', $4, NOW());
      `,
      [
        idSolicitud,
        idUsuario,
        solicitud.estado_actual,
        `Orden de cobro emitida: ${numeroOrden} por Bs. ${Number(importe).toFixed(2)}`,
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
        idUsuario,
        orden.id_orden,
        JSON.stringify({
          id_solicitud: idSolicitud,
          codigo_solicitud: solicitud.codigo_solicitud,
          numero_orden: numeroOrden,
          importe: Number(importe),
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
  medioPago = "QR",
  importeIntentado,
  referenciaExterna,
  aprobar = true,
  resultadoTexto = "",
  idUsuario,
}) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const ordenRes = await client.query(
      `
        SELECT oc.*, s.codigo_solicitud, s.estado_actual AS estado_solicitud
        FROM orden_cobro oc
        INNER JOIN solicitud s ON s.id_solicitud = oc.id_solicitud
        WHERE oc.id_orden = $1
        FOR UPDATE;
      `,
      [idOrden]
    );

    if (ordenRes.rowCount === 0) {
      const err = new Error("La orden de cobro no existe.");
      err.status = 404;
      throw err;
    }

    const orden = ordenRes.rows[0];

    if (orden.estado === "PAGADA") {
      const err = new Error("Esta orden de cobro ya se encuentra pagada.");
      err.status = 409;
      throw err;
    }

    if (orden.estado !== "VIGENTE") {
      const err = new Error(
        `No se pueden registrar pagos en una orden con estado ${orden.estado}.`
      );
      err.status = 409;
      throw err;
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
      referenciaExterna && referenciaExterna.trim() !== ""
        ? referenciaExterna.trim()
        : `${prefijoMedio}-${Date.now()}-${numeroIntento}`;
    const baseResultado = aprobar
      ? `Pago confirmado (${medioPago})`
      : `Pago rechazado (${medioPago})`;
    const resultado =
      resultadoTexto && resultadoTexto.trim() !== ""
        ? resultadoTexto.trim()
        : baseResultado;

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
      [
        idOrden,
        numeroIntento,
        ref,
        importeIntentado ?? orden.importe,
        estadoPago,
        resultado,
      ]
    );

    const pago = pagoInsert.rows[0];

    if (aprobar) {
      await client.query(
        `
          UPDATE orden_cobro
          SET estado = 'PAGADA'
          WHERE id_orden = $1;
        `,
        [idOrden]
      );

      await client.query(
        `
          UPDATE solicitud
          SET estado_actual = 'EN_EMISION'
          WHERE id_solicitud = $1;
        `,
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
          idUsuario,
          orden.estado_solicitud,
          `Pago confirmado vía ${medioPago} (${orden.numero_orden} · Ref: ${ref})`,
        ]
      );
    } else {
      await client.query(
        `
          UPDATE orden_cobro
          SET estado = 'VIGENTE'
          WHERE id_orden = $1;
        `,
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
        idUsuario,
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