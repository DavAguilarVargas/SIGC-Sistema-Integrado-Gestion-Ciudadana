import { pool } from "../../../config/database.js";

// Listar solicitudes visibles para el contexto activo.
//
// El alcance ya fue decidido por el servicio:
//   - INSTITUCION: todas las solicitudes de tramites de la institucion.
//   - UNIDAD:      solicitudes con asignacion activa a un funcionario
//                  que pertenece (activo) a la unidad del contexto.
//   - ASIGNADA:    solicitudes con asignacion activa al funcionario.
//
// Todas las consultas usan parametros; nunca se concatenan valores.
export async function listarSolicitudes({
  alcance,
  idUsuario,
  idInstitucion,
  idUnidad,
  estado,
  soloVencidas,
  limite,
  desplazamiento,
}) {
  const parametros = [];
  const condiciones = [];

  const agregar = (valor) => {
    parametros.push(valor);
    return `$${parametros.length}`;
  };

  // Aislamiento por institucion del contexto activo.
  if (idInstitucion !== null) {
    condiciones.push(`t.id_institucion = ${agregar(idInstitucion)}`);
  }

  if (alcance === "UNIDAD") {
    condiciones.push(`
      EXISTS (
        SELECT 1
        FROM funcionario_unidad fu
        WHERE fu.id_funcionario = a.id_funcionario
          AND fu.id_unidad = ${agregar(idUnidad)}
          AND fu.estado = 'ACTIVO'
      )
    `);
  }

  if (alcance === "ASIGNADA") {
    condiciones.push(`
      a.id_funcionario = (
        SELECT f_yo.id_funcionario
        FROM funcionario f_yo
        WHERE f_yo.id_usuario = ${agregar(idUsuario)}
          AND f_yo.estado = 'ACTIVO'
      )
    `);
  }

  if (estado !== null) {
    condiciones.push(`s.estado_actual = ${agregar(estado)}`);
  }

  // RN-13: fuera de plazo y no finalizada.
  if (soloVencidas) {
    condiciones.push(`
      s.fecha_limite IS NOT NULL
      AND s.fecha_limite < CURRENT_DATE
      AND s.estado_actual NOT IN ('FINALIZADA', 'RECHAZADA', 'CANCELADA')
    `);
  }

  const where =
    condiciones.length > 0 ? `WHERE ${condiciones.join(" AND ")}` : "";

  const pLimite = agregar(limite);
  const pDesplazamiento = agregar(desplazamiento);

  const resultado = await pool.query(
    `
      WITH cola AS (
        -- Turno de llegada por trámite: solo solicitudes que esperan
        -- atención (REGISTRADA y EN_REVISION), sin depender de los filtros.
        SELECT q.id_solicitud,
          ROW_NUMBER() OVER (
            PARTITION BY q.id_tramite ORDER BY q.fecha_registro, q.id_solicitud
          )::int AS posicion_cola,
          COUNT(*) OVER (PARTITION BY q.id_tramite)::int AS total_cola
        FROM solicitud q
        WHERE q.estado_actual IN ('REGISTRADA', 'EN_REVISION')
      )
      SELECT
        s.id_solicitud,
        s.codigo_solicitud,
        s.fecha_registro,
        s.fecha_limite,
        s.estado_actual,
        (
          s.fecha_limite IS NOT NULL
          AND s.fecha_limite < CURRENT_DATE
          AND s.estado_actual NOT IN ('FINALIZADA', 'RECHAZADA', 'CANCELADA')
        ) AS vencida,
        t.id_tramite,
        t.nombre AS tramite,
        i.id_institucion,
        i.nombre AS institucion,
        a.id_asignacion,
        a.id_funcionario AS id_funcionario_asignado,
        u_asig.nombre_usuario AS funcionario_asignado,
        cola.posicion_cola,
        cola.total_cola,
        COUNT(*) OVER() AS total
      FROM solicitud s
      INNER JOIN tramite t
        ON t.id_tramite = s.id_tramite
      INNER JOIN institucion i
        ON i.id_institucion = t.id_institucion
      LEFT JOIN asignacion_solicitud a
        ON a.id_solicitud = s.id_solicitud
        AND a.estado = 'ACTIVA'
      LEFT JOIN funcionario f_asig
        ON f_asig.id_funcionario = a.id_funcionario
      LEFT JOIN usuario u_asig
        ON u_asig.id_usuario = f_asig.id_usuario
      LEFT JOIN cola
        ON cola.id_solicitud = s.id_solicitud
      ${where}
      ORDER BY s.fecha_limite ASC NULLS LAST, s.fecha_registro DESC
      LIMIT ${pLimite}
      OFFSET ${pDesplazamiento};
    `,
    parametros
  );

  const total =
    resultado.rows.length > 0 ? Number(resultado.rows[0].total) : 0;

  const items = resultado.rows.map(({ total: _total, ...fila }) => fila);

  return { items, total };
}
