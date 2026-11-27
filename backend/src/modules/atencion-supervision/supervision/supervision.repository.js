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

// Alcance segun contexto activo: si hay idUnidad, filtra por unidad
// via asignacion_solicitud o tramite; si no, por toda la institucion.
function construirFiltroAlcance({ idInstitucion, idUnidad }) {
  const params = [idInstitucion];
  let condUnidad = "";

  if (idUnidad !== null && idUnidad !== undefined) {
    params.push(idUnidad);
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
            AND fu.id_unidad = $2
        )
        OR EXISTS (
          SELECT 1
          FROM tramite_unidad tu
          WHERE tu.id_tramite = t.id_tramite
            AND tu.id_unidad = $2
        )
      )
    `;
  }

  return {
    whereSql: `t.id_institucion = $1 ${condUnidad}`,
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