import { pool } from '../../../config/database.js';
import { randomBytes } from 'node:crypto';

export async function obtenerCiudadanoPorUsuario(idUsuario) {
  const r = await pool.query(`
    SELECT c.id_ciudadano, c.nombres, c.apellidos, c.numero_documento,
           u.id_usuario, u.correo
    FROM ciudadano c
    JOIN usuario u ON u.id_usuario = c.id_usuario
    WHERE c.id_usuario = $1 AND u.estado = 'ACTIVO'
  `, [idUsuario]);
  return r.rows[0] || null;
}

export async function crearSolicitud({ idUsuario, idTramite, observacion }) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const ciudadanoResult = await client.query(`
      SELECT c.id_ciudadano
      FROM ciudadano c JOIN usuario u ON u.id_usuario = c.id_usuario
      WHERE c.id_usuario = $1 AND u.estado = 'ACTIVO'
      FOR SHARE OF c
    `, [idUsuario]);
    if (!ciudadanoResult.rowCount) {
      const e = new Error('La cuenta autenticada no tiene un perfil de ciudadano.');
      e.statusCode = 403;
      throw e;
    }
    const tramiteResult = await client.query(`
      SELECT t.id_tramite, t.plazo_dias
      FROM tramite t JOIN institucion i ON i.id_institucion = t.id_institucion
      WHERE t.id_tramite = $1 AND t.estado = 'ACTIVO' AND i.estado = 'ACTIVA'
      FOR SHARE OF t
    `, [idTramite]);
    if (!tramiteResult.rowCount) {
      const e = new Error('El trámite no existe o no está disponible.');
      e.statusCode = 404;
      throw e;
    }
    const { id_ciudadano } = ciudadanoResult.rows[0];
    const { plazo_dias } = tramiteResult.rows[0];
    const codigo = `SIGC-${new Date().getFullYear()}-${cryptoRandom()}`;
    const insert = await client.query(`
      INSERT INTO solicitud (id_ciudadano, id_tramite, codigo_solicitud, fecha_limite)
      VALUES ($1, $2, $3, CASE WHEN $4::integer IS NULL THEN NULL
        ELSE (CURRENT_DATE + $4::integer)::date END)
      RETURNING id_solicitud, id_tramite, codigo_solicitud, fecha_registro,
                fecha_limite, estado_actual
    `, [id_ciudadano, idTramite, codigo, plazo_dias]);
    const solicitud = insert.rows[0];
    await client.query(`
      INSERT INTO historial_estado
        (id_solicitud, id_usuario, estado_anterior, estado_nuevo, observacion)
      VALUES ($1, $2, NULL, 'REGISTRADA', $3)
    `, [solicitud.id_solicitud, idUsuario, observacion]);
    await client.query(`
      INSERT INTO auditoria (id_usuario, operacion, entidad_afectada, id_elemento_afectado, detalle)
      VALUES ($1, 'CREAR_SOLICITUD', 'solicitud', $2, $3)
    `, [idUsuario, solicitud.id_solicitud, `Solicitud ${solicitud.codigo_solicitud} registrada`]);
    await client.query('COMMIT');
    return solicitud;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

function cryptoRandom() {
  return randomBytes(6).toString('hex').toUpperCase();
}

// Cola de atención por trámite (transparencia para el ciudadano).
// Solo cuentan las solicitudes que esperan atención de la institución
// (REGISTRADA y EN_REVISION). Las observadas esperan al ciudadano y
// las finalizadas/rechazadas/canceladas ya salieron de la cola.
// El orden es de llegada: fecha_registro y, en empate, id_solicitud.
// Solo se exponen números; nunca datos de otros ciudadanos.
const CTE_COLA = `
  cola AS (
    SELECT q.id_solicitud,
      ROW_NUMBER() OVER (
        PARTITION BY q.id_tramite ORDER BY q.fecha_registro, q.id_solicitud
      )::int AS posicion_cola,
      COUNT(*) OVER (PARTITION BY q.id_tramite)::int AS total_cola
    FROM solicitud q
    WHERE q.estado_actual IN ('REGISTRADA', 'EN_REVISION')
  )
`;

export async function listarSolicitudesCiudadano(idUsuario, { estado } = {}) {
  const r = await pool.query(`
    WITH ${CTE_COLA}
    SELECT s.id_solicitud, s.id_tramite, t.nombre AS tramite,
      i.nombre AS institucion, s.codigo_solicitud, s.fecha_registro,
      s.fecha_limite, s.estado_actual,
      cola.posicion_cola, cola.total_cola
    FROM solicitud s
    JOIN ciudadano c ON c.id_ciudadano = s.id_ciudadano
    JOIN tramite t ON t.id_tramite = s.id_tramite
    JOIN institucion i ON i.id_institucion = t.id_institucion
    LEFT JOIN cola ON cola.id_solicitud = s.id_solicitud
    WHERE c.id_usuario = $1 AND ($2::varchar IS NULL OR s.estado_actual = $2)
    ORDER BY s.fecha_registro DESC, s.id_solicitud DESC
  `, [idUsuario, estado || null]);
  return r.rows;
}

export async function obtenerSolicitudCiudadano(idUsuario, idSolicitud) {
  const r = await pool.query(`
    WITH ${CTE_COLA}
    SELECT s.id_solicitud, s.id_tramite, t.nombre AS tramite,
      t.costo, t.requiere_pago,
      i.nombre AS institucion, s.codigo_solicitud, s.fecha_registro,
      s.fecha_limite, s.estado_actual,
      cola.posicion_cola, cola.total_cola
    FROM solicitud s
    JOIN ciudadano c ON c.id_ciudadano = s.id_ciudadano
    JOIN tramite t ON t.id_tramite = s.id_tramite
    JOIN institucion i ON i.id_institucion = t.id_institucion
    LEFT JOIN cola ON cola.id_solicitud = s.id_solicitud
    WHERE c.id_usuario = $1 AND s.id_solicitud = $2
  `, [idUsuario, idSolicitud]);
  if (!r.rowCount) return null;
  const solicitud = r.rows[0];
  const [documentos, historial] = await Promise.all([
    pool.query(`SELECT id_documento, id_requisito, nombre_archivo, fecha_presentacion, estado_revision
      FROM documento WHERE id_solicitud = $1 ORDER BY fecha_presentacion`, [idSolicitud]),
    pool.query(`SELECT id_historial, estado_anterior, estado_nuevo, observacion, fecha_operacion
      FROM historial_estado WHERE id_solicitud = $1 ORDER BY fecha_operacion`, [idSolicitud]),
  ]);
  return { ...solicitud, documentos: documentos.rows, historial: historial.rows };
}


export async function verificarSolicitudCiudadano(idUsuario, idSolicitud) {
  const r = await pool.query(`
    SELECT s.id_solicitud, s.id_tramite
    FROM solicitud s
    JOIN ciudadano c ON c.id_ciudadano = s.id_ciudadano
    WHERE c.id_usuario = $1 AND s.id_solicitud = $2
  `, [idUsuario, idSolicitud]);
  return r.rows[0] || null;
}

export async function verificarRequisitoDelTramite(idTramite, idRequisito) {
  if (idRequisito == null) return true;
  const r = await pool.query(`
    SELECT 1 FROM tramite_requisito
    WHERE id_tramite = $1 AND id_requisito = $2
  `, [idTramite, idRequisito]);
  return r.rowCount > 0;
}

export async function registrarDocumento({ idSolicitud, idRequisito, nombreArchivo, rutaArchivo }) {
  const r = await pool.query(`
    INSERT INTO documento (id_solicitud, id_requisito, nombre_archivo, ruta_archivo)
    VALUES ($1, $2, $3, $4)
    RETURNING id_documento, id_solicitud, id_requisito, nombre_archivo,
              fecha_presentacion, estado_revision
  `, [idSolicitud, idRequisito, nombreArchivo, rutaArchivo]);
  return r.rows[0];
}

export async function obtenerRutaDocumentoCiudadano(idUsuario, idSolicitud, idDocumento) {
  const r = await pool.query(`
    SELECT d.id_documento, d.ruta_archivo, d.nombre_archivo
    FROM documento d
    JOIN solicitud s ON s.id_solicitud = d.id_solicitud
    JOIN ciudadano c ON c.id_ciudadano = s.id_ciudadano
    WHERE c.id_usuario = $1 AND s.id_solicitud = $2 AND d.id_documento = $3
  `, [idUsuario, idSolicitud, idDocumento]);
  return r.rows[0] || null;
}
const ESTADOS_CANCELABLES = [
  "REGISTRADA",
  "OBSERVADA",
  "EN_CORRECCION",
  "PENDIENTE_PAGO",
];

export async function subsanarSolicitudCiudadano({
  idUsuario,
  idSolicitud,
  observacion,
}) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const solRes = await client.query(
      `
        SELECT s.id_solicitud, s.codigo_solicitud, s.estado_actual
        FROM solicitud s
        JOIN ciudadano c ON c.id_ciudadano = s.id_ciudadano
        WHERE c.id_usuario = $1 AND s.id_solicitud = $2
        FOR UPDATE OF s;
      `,
      [idUsuario, idSolicitud]
    );

    if (!solRes.rowCount) {
      const e = new Error("Solicitud no encontrada.");
      e.statusCode = 404;
      throw e;
    }

    const solicitud = solRes.rows[0];
    if (solicitud.estado_actual !== "OBSERVADA") {
      const e = new Error(
        "Solo puedes subsanar solicitudes que se encuentran en estado OBSERVADA."
      );
      e.statusCode = 409;
      throw e;
    }

    await client.query(
      `UPDATE solicitud SET estado_actual = 'EN_REVISION' WHERE id_solicitud = $1;`,
      [idSolicitud]
    );

    // RN-10: trazabilidad del paso por corrección ciudadana hacia nueva revisión.
    await client.query(
      `
        INSERT INTO historial_estado
          (id_solicitud, id_usuario, estado_anterior, estado_nuevo, observacion)
        VALUES ($1, $2, 'OBSERVADA', 'EN_CORRECCION', $3);
      `,
      [idSolicitud, idUsuario, observacion]
    );

    const histFinal = await client.query(
      `
        INSERT INTO historial_estado
          (id_solicitud, id_usuario, estado_anterior, estado_nuevo, observacion)
        VALUES ($1, $2, 'EN_CORRECCION', 'EN_REVISION', 'Subsanación enviada por el ciudadano para nueva revisión.')
        RETURNING id_historial, fecha_operacion;
      `,
      [idSolicitud, idUsuario]
    );

    // Notificar al funcionario asignado activo si existe (CU-17).
    const asigRes = await client.query(
      `
        SELECT f.id_usuario
        FROM asignacion_solicitud a
        JOIN funcionario f ON f.id_funcionario = a.id_funcionario
        WHERE a.id_solicitud = $1 AND a.estado = 'ACTIVA'
        LIMIT 1;
      `,
      [idSolicitud]
    );

    if (asigRes.rowCount > 0) {
      await client.query(
        `
          INSERT INTO notificacion (id_usuario, id_solicitud, tipo, mensaje)
          VALUES ($1, $2, 'SUBSANACION_RECIBIDA', $3);
        `,
        [
          asigRes.rows[0].id_usuario,
          idSolicitud,
          `El ciudadano subsanó la solicitud ${solicitud.codigo_solicitud}: ${observacion}`,
        ]
      );
    }

    await client.query(
      `
        INSERT INTO auditoria (id_usuario, operacion, entidad_afectada, id_elemento_afectado, detalle)
        VALUES ($1, 'SUBSANAR_SOLICITUD', 'solicitud', $2, $3);
      `,
      [
        idUsuario,
        idSolicitud,
        JSON.stringify({
          codigo_solicitud: solicitud.codigo_solicitud,
          estado_anterior: "OBSERVADA",
          estado_nuevo: "EN_REVISION",
        }),
      ]
    );

    await client.query("COMMIT");
    return {
      id_solicitud: idSolicitud,
      codigo_solicitud: solicitud.codigo_solicitud,
      estado_anterior: "OBSERVADA",
      estado_nuevo: "EN_REVISION",
      fecha_operacion: histFinal.rows[0].fecha_operacion,
    };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function cancelarSolicitudCiudadano({
  idUsuario,
  idSolicitud,
  motivo,
}) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const solRes = await client.query(
      `
        SELECT s.id_solicitud, s.codigo_solicitud, s.estado_actual
        FROM solicitud s
        JOIN ciudadano c ON c.id_ciudadano = s.id_ciudadano
        WHERE c.id_usuario = $1 AND s.id_solicitud = $2
        FOR UPDATE OF s;
      `,
      [idUsuario, idSolicitud]
    );

    if (!solRes.rowCount) {
      const e = new Error("Solicitud no encontrada.");
      e.statusCode = 404;
      throw e;
    }

    const solicitud = solRes.rows[0];
    if (!ESTADOS_CANCELABLES.includes(solicitud.estado_actual)) {
      const e = new Error(
        `No es posible cancelar una solicitud en estado ${solicitud.estado_actual}.`
      );
      e.statusCode = 409;
      throw e;
    }

    await client.query(
      `UPDATE solicitud SET estado_actual = 'CANCELADA' WHERE id_solicitud = $1;`,
      [idSolicitud]
    );

    const hist = await client.query(
      `
        INSERT INTO historial_estado
          (id_solicitud, id_usuario, estado_anterior, estado_nuevo, observacion)
        VALUES ($1, $2, $3, 'CANCELADA', $4)
        RETURNING id_historial, fecha_operacion;
      `,
      [idSolicitud, idUsuario, solicitud.estado_actual, motivo]
    );

    await client.query(
      `
        INSERT INTO auditoria (id_usuario, operacion, entidad_afectada, id_elemento_afectado, detalle)
        VALUES ($1, 'CANCELAR_SOLICITUD', 'solicitud', $2, $3);
      `,
      [
        idUsuario,
        idSolicitud,
        JSON.stringify({
          codigo_solicitud: solicitud.codigo_solicitud,
          estado_anterior: solicitud.estado_actual,
          estado_nuevo: "CANCELADA",
        }),
      ]
    );

    await client.query("COMMIT");
    return {
      id_solicitud: idSolicitud,
      codigo_solicitud: solicitud.codigo_solicitud,
      estado_anterior: solicitud.estado_actual,
      estado_nuevo: "CANCELADA",
      fecha_operacion: hist.rows[0].fecha_operacion,
    };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}