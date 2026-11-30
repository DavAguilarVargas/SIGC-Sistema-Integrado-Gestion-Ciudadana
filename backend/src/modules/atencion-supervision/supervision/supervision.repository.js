import { pool } from "../../../config/database.js";

const ESTADOS_ACTIVOS_PLAZO = [
  "REGISTRADA",
  "EN_REVISION",
  "OBSERVADA",
  "EN_CORRECCION",
  "APROBADA",
  "PENDIENTE_PAGO",
  "EN_EMISION",
];

function construirFiltroAlcance({ idInstitucion, idUnidad, estado = null }) {
  const params = [idInstitucion];
  let condUnidad = "";
  let condEstado = "";

  if (idUnidad !== null && idUnidad !== undefined) {
    params.push(idUnidad);
    const idxUnidad = params.length;
    condUnidad = `
      AND (
        EXISTS (
          SELECT 1
          FROM asignacion_solicitud a
          INNER JOIN funcionario_unidad fu
            ON fu.id_funcionario = a.id_funcionario
           AND fu.estado = 'ACTIVO'
          WHERE a.id_solicitud = s.id_solicitud
            AND a.estado = 'ACTIVA'
            AND fu.id_unidad = $${idxUnidad}
        )
        OR EXISTS (
          SELECT 1
          FROM tramite_unidad tu
          WHERE tu.id_tramite = t.id_tramite
            AND tu.id_unidad = $${idxUnidad}
        )
      )
    `;
  }

  if (estado) {
    params.push(estado);
    condEstado = ` AND s.estado_actual = $${params.length}`;
  }

  return {
    whereSql: `t.id_institucion = $1 ${condUnidad}${condEstado}`,
    params,
  };
}

export async function obtenerIndicadoresSupervision({
  idInstitucion,
  idUnidad = null,
}) {
  const { whereSql, params } = construirFiltroAlcance({
    idInstitucion,
    idUnidad,
  });

  const resumenRes = await pool.query(
    `
      SELECT
        COUNT(*)::int AS total_solicitudes,
        COUNT(*) FILTER (WHERE s.estado_actual = 'EN_REVISION')::int AS en_revision,
        COUNT(*) FILTER (
          WHERE s.estado_actual IN ('OBSERVADA', 'EN_CORRECCION')
        )::int AS observadas_o_correccion,
        COUNT(*) FILTER (
          WHERE s.estado_actual IN ('APROBADA', 'PENDIENTE_PAGO', 'EN_EMISION')
        )::int AS aprobadas_en_curso,
        COUNT(*) FILTER (
          WHERE s.estado_actual IN ('FINALIZADA', 'RECHAZADA', 'CANCELADA')
        )::int AS cerradas,
        COUNT(*) FILTER (
          WHERE s.fecha_limite IS NOT NULL
            AND s.fecha_limite < CURRENT_TIMESTAMP
            AND s.estado_actual = ANY($${params.length + 1}::text[])
        )::int AS vencidas
      FROM solicitud s
      INNER JOIN tramite t
        ON t.id_tramite = s.id_tramite
      WHERE ${whereSql};
    `,
    [...params, ESTADOS_ACTIVOS_PLAZO]
  );

  const porEstadoRes = await pool.query(
    `
      SELECT
        s.estado_actual AS estado,
        COUNT(*)::int AS total
      FROM solicitud s
      INNER JOIN tramite t
        ON t.id_tramite = s.id_tramite
      WHERE ${whereSql}
      GROUP BY s.estado_actual
      ORDER BY total DESC, s.estado_actual ASC;
    `,
    params
  );

  const cargaFuncionariosRes = await pool.query(
    `
      SELECT
        f.id_funcionario,
        f.codigo_funcionario,
        u.nombre_usuario,
        uo.nombre AS unidad,
        COUNT(a.id_asignacion)::int AS asignaciones_activas
      FROM funcionario f
      INNER JOIN usuario u
        ON u.id_usuario = f.id_usuario
      INNER JOIN funcionario_unidad fu
        ON fu.id_funcionario = f.id_funcionario
       AND fu.estado = 'ACTIVO'
      INNER JOIN unidad_organizativa uo
        ON uo.id_unidad = fu.id_unidad
      LEFT JOIN asignacion_solicitud a
        ON a.id_funcionario = f.id_funcionario
       AND a.estado = 'ACTIVA'
      WHERE f.estado = 'ACTIVO'
        AND u.estado = 'ACTIVO'
        AND uo.estado = 'ACTIVA'
        AND uo.id_institucion = $1
        AND ($2::int IS NULL OR fu.id_unidad = $2::int)
      GROUP BY
        f.id_funcionario,
        f.codigo_funcionario,
        u.nombre_usuario,
        uo.nombre
      ORDER BY asignaciones_activas DESC, u.nombre_usuario ASC;
    `,
    [idInstitucion, idUnidad ?? null]
  );

  return {
    alcance: idUnidad ? "Unidad" : "Institucion",
    resumen: resumenRes.rows[0] || {
      total_solicitudes: 0,
      en_revision: 0,
      observadas_o_correccion: 0,
      aprobadas_en_curso: 0,
      cerradas: 0,
      vencidas: 0,
    },
    por_estado: porEstadoRes.rows,
    carga_funcionarios: cargaFuncionariosRes.rows,
  };
}

export async function obtenerReporteGestion({
  idInstitucion,
  idUnidad = null,
  estado = null,
}) {
  const base = await obtenerIndicadoresSupervision({
    idInstitucion,
    idUnidad,
  });

  const { whereSql, params } = construirFiltroAlcance({
    idInstitucion,
    idUnidad,
    estado,
  });

  const tiemposRes = await pool.query(
    `
      WITH primera_asignacion AS (
        SELECT
          a.id_solicitud,
          MIN(a.fecha_asignacion) AS fecha_primera_asignacion
        FROM asignacion_solicitud a
        GROUP BY a.id_solicitud
      ),
      cierre_solicitud AS (
        SELECT
          h.id_solicitud,
          MAX(h.fecha_operacion) AS fecha_cierre
        FROM historial_estado h
        WHERE h.estado_nuevo IN ('FINALIZADA', 'RECHAZADA', 'CANCELADA')
        GROUP BY h.id_solicitud
      )
      SELECT
        ROUND(
          AVG(
            EXTRACT(EPOCH FROM (pa.fecha_primera_asignacion - s.fecha_registro)) / 3600.0
          )::numeric,
          1
        ) AS horas_promedio_asignacion,
        ROUND(
          AVG(
            EXTRACT(EPOCH FROM (cs.fecha_cierre - s.fecha_registro)) / 3600.0
          )::numeric,
          1
        ) AS horas_promedio_atencion,
        COUNT(*) FILTER (
          WHERE s.estado_actual = 'FINALIZADA'
            AND (s.fecha_limite IS NULL OR cs.fecha_cierre <= s.fecha_limite)
        )::int AS finalizadas_a_tiempo,
        COUNT(*) FILTER (
          WHERE s.estado_actual = 'FINALIZADA'
        )::int AS total_finalizadas
      FROM solicitud s
      INNER JOIN tramite t
        ON t.id_tramite = s.id_tramite
      LEFT JOIN primera_asignacion pa
        ON pa.id_solicitud = s.id_solicitud
      LEFT JOIN cierre_solicitud cs
        ON cs.id_solicitud = s.id_solicitud
      WHERE ${whereSql};
    `,
    params
  );

  const porTramiteRes = await pool.query(
    `
      SELECT
        t.id_tramite,
        t.nombre AS tramite,
        COUNT(s.id_solicitud)::int AS total,
        COUNT(s.id_solicitud) FILTER (
          WHERE s.estado_actual = 'FINALIZADA'
        )::int AS finalizadas,
        COUNT(s.id_solicitud) FILTER (
          WHERE s.estado_actual IN ('OBSERVADA', 'EN_CORRECCION')
        )::int AS observadas,
        COUNT(s.id_solicitud) FILTER (
          WHERE s.fecha_limite IS NOT NULL
            AND s.fecha_limite < CURRENT_TIMESTAMP
            AND s.estado_actual = ANY($${params.length + 1}::text[])
        )::int AS vencidas
      FROM solicitud s
      INNER JOIN tramite t
        ON t.id_tramite = s.id_tramite
      WHERE ${whereSql}
      GROUP BY t.id_tramite, t.nombre
      ORDER BY total DESC, t.nombre ASC;
    `,
    [...params, ESTADOS_ACTIVOS_PLAZO]
  );

  const tiempos = tiemposRes.rows[0] || {};
  const finalizadas = Number(tiempos.total_finalizadas || 0);
  const aTiempo = Number(tiempos.finalizadas_a_tiempo || 0);
  const cumplimientoPorcentaje =
    finalizadas > 0 ? Number(((aTiempo / finalizadas) * 100).toFixed(1)) : 100;

  return {
    generado_en: new Date().toISOString(),
    alcance: base.alcance,
    filtro_estado: estado || "TODOS",
    resumen: base.resumen,
    por_estado: base.por_estado,
    carga_funcionarios: base.carga_funcionarios,
    tiempos_y_plazos: {
      horas_promedio_asignacion:
        tiempos.horas_promedio_asignacion !== null &&
        tiempos.horas_promedio_asignacion !== undefined
          ? Number(tiempos.horas_promedio_asignacion)
          : null,
      horas_promedio_atencion:
        tiempos.horas_promedio_atencion !== null &&
        tiempos.horas_promedio_atencion !== undefined
          ? Number(tiempos.horas_promedio_atencion)
          : null,
      finalizadas_a_tiempo: aTiempo,
      total_finalizadas: finalizadas,
      cumplimiento_plazos_pct: cumplimientoPorcentaje,
    },
    por_tramite: porTramiteRes.rows,
  };
}