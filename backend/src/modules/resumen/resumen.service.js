import { pool } from "../../config/database.js";

const ETIQUETAS_ESTADO = {
  REGISTRADA: "Solicitud registrada",
  EN_REVISION: "Solicitud en revisión",
  OBSERVADA: "Solicitud observada",
  EN_CORRECCION: "Subsanación enviada",
  APROBADA: "Solicitud aprobada",
  PENDIENTE_PAGO: "Orden de cobro emitida",
  EN_EMISION: "En emisión de resultado",
  RECHAZADA: "Solicitud rechazada",
  FINALIZADA: "Trámite finalizado",
  CANCELADA: "Solicitud cancelada",
};

function formatearAccionEstado(estadoAnterior, estadoNuevo) {
  if (!estadoAnterior) {
    return "Solicitud registrada";
  }
  return ETIQUETAS_ESTADO[estadoNuevo] || `Estado: ${estadoNuevo}`;
}

function formatearOperacionAuditoria(operacion) {
  if (!operacion) return "Operación registrada";
  const texto = String(operacion).replace(/_/g, " ").toLowerCase();
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

export async function obtenerResumenDashboard(auth) {
  const idUsuario = Number(auth?.id_usuario ?? auth?.usuario?.id_usuario);
  const contexto = auth?.contexto_activo || {};
  const rol = String(contexto.rol || auth?.rol || "")
    .trim()
    .toUpperCase();
  const alcance = String(contexto.alcance || "")
    .trim()
    .toUpperCase();
  const idInstitucion = contexto.id_institucion ?? null;
  const idUnidad = contexto.id_unidad ?? null;

  // 1. Perfil CIUDADANO: métricas y movimientos de sus propias solicitudes
  if (rol === "CIUDADANO") {
    const [metricasRes, actividadRes] = await Promise.all([
      pool.query(
        `
          SELECT
            COUNT(*)::int AS total,
            COUNT(*) FILTER (
              WHERE s.estado_actual IN (
                'REGISTRADA', 'EN_REVISION', 'EN_CORRECCION', 'APROBADA', 'EN_EMISION'
              )
            )::int AS en_gestion,
            COUNT(*) FILTER (
              WHERE s.estado_actual IN ('FINALIZADA', 'RECHAZADA', 'CANCELADA')
            )::int AS atendidas,
            COUNT(*) FILTER (
              WHERE s.estado_actual IN ('OBSERVADA', 'PENDIENTE_PAGO')
            )::int AS pendientes
          FROM solicitud s
          INNER JOIN ciudadano c ON c.id_ciudadano = s.id_ciudadano
          WHERE c.id_usuario = $1;
        `,
        [idUsuario]
      ),
      pool.query(
        `
          SELECT
            s.codigo_solicitud AS codigo,
            h.estado_anterior,
            h.estado_nuevo,
            t.nombre AS modulo,
            h.fecha_operacion AS fecha
          FROM historial_estado h
          INNER JOIN solicitud s ON s.id_solicitud = h.id_solicitud
          INNER JOIN ciudadano c ON c.id_ciudadano = s.id_ciudadano
          INNER JOIN tramite t ON t.id_tramite = s.id_tramite
          WHERE c.id_usuario = $1
          ORDER BY h.fecha_operacion DESC, h.id_historial DESC
          LIMIT 5;
        `,
        [idUsuario]
      ),
    ]);

    const m = metricasRes.rows[0] || {};

    return {
      etiquetaAlcance: "Mis trámites en PostgreSQL",
      metricas: [
        {
          etiqueta: "Mis solicitudes",
          valor: String(m.total ?? 0),
          detalle: "Total registradas",
          simbolo: "▤",
        },
        {
          etiqueta: "En gestión",
          valor: String(m.en_gestion ?? 0),
          detalle: "En proceso institucional",
          simbolo: "◷",
        },
        {
          etiqueta: "Atendidas",
          valor: String(m.atendidas ?? 0),
          detalle: "Concluidas",
          simbolo: "✓",
        },
        {
          etiqueta: "Pendientes de acción",
          valor: String(m.pendientes ?? 0),
          detalle: "Observadas o por pagar",
          simbolo: "!",
        },
      ],
      actividad: actividadRes.rows.map((row) => ({
        codigo: row.codigo,
        accion: formatearAccionEstado(row.estado_anterior, row.estado_nuevo),
        modulo: row.modulo,
        fecha: row.fecha,
      })),
    };
  }

  // 2. Perfil AUDITOR: indicadores de trazabilidad y controles CU-18
  if (rol === "AUDITOR") {
    const [metricasRes, actividadRes] = await Promise.all([
      pool.query(`
        SELECT
          (SELECT COUNT(*)::int FROM auditoria) AS eventos_auditados,
          (
            SELECT COUNT(*)::int
            FROM solicitud
            WHERE estado_actual IN (
              'REGISTRADA', 'EN_REVISION', 'OBSERVADA', 'EN_CORRECCION',
              'APROBADA', 'PENDIENTE_PAGO', 'EN_EMISION'
            )
          ) AS en_gestion,
          (
            SELECT COUNT(*)::int
            FROM solicitud
            WHERE estado_actual IN ('FINALIZADA', 'RECHAZADA', 'CANCELADA')
          ) AS atendidas,
          (SELECT COUNT(*)::int FROM control_tramite) AS controles;
      `),
      pool.query(`
        SELECT
          COALESCE(u.nombre_usuario, 'Sistema') AS codigo,
          a.operacion AS accion,
          a.entidad_afectada AS modulo,
          a.fecha_hora AS fecha
        FROM auditoria a
        LEFT JOIN usuario u ON u.id_usuario = a.id_usuario
        ORDER BY a.fecha_hora DESC, a.id_auditoria DESC
        LIMIT 5;
      `),
    ]);

    const m = metricasRes.rows[0] || {};

    return {
      etiquetaAlcance: "Bitácora global en tiempo real",
      metricas: [
        {
          etiqueta: "Eventos auditados",
          valor: String(m.eventos_auditados ?? 0),
          detalle: "Registros en bitácora",
          simbolo: "⌁",
        },
        {
          etiqueta: "Trámites activos",
          valor: String(m.en_gestion ?? 0),
          detalle: "Solicitudes en curso",
          simbolo: "◷",
        },
        {
          etiqueta: "Trámites cerrados",
          valor: String(m.atendidas ?? 0),
          detalle: "Finalizados o rechazados",
          simbolo: "✓",
        },
        {
          etiqueta: "Controles CU-18",
          valor: String(m.controles ?? 0),
          detalle: "Hallazgos de supervisión",
          simbolo: "◎",
        },
      ],
      actividad: actividadRes.rows.map((row) => ({
        codigo: row.codigo,
        accion: formatearOperacionAuditoria(row.accion),
        modulo: row.modulo,
        fecha: row.fecha,
      })),
    };
  }

  // 3. Perfil ADMINISTRADOR_SIGC: indicadores de catálogo, entidades y usuarios
  if (rol === "ADMINISTRADOR_SIGC") {
    const esAlcanceInstitucion = alcance === "INSTITUCION" && idInstitucion;

    const metricasPromise = esAlcanceInstitucion
      ? pool.query(
          `
            SELECT
              (SELECT COUNT(*)::int FROM unidad_organizativa WHERE id_institucion = $1 AND estado = 'ACTIVA') AS entidades,
              (SELECT COUNT(*)::int FROM tramite WHERE id_institucion = $1 AND estado = 'ACTIVO') AS tramites,
              (
                SELECT COUNT(DISTINCT ur.id_usuario)::int
                FROM usuario_rol ur
                INNER JOIN usuario u ON u.id_usuario = ur.id_usuario
                WHERE ur.id_institucion = $1 AND ur.estado = 'ACTIVO' AND u.estado = 'ACTIVO'
              ) AS usuarios,
              (
                SELECT COUNT(*)::int
                FROM solicitud s
                INNER JOIN tramite t ON t.id_tramite = s.id_tramite
                WHERE t.id_institucion = $1
              ) AS solicitudes;
          `,
          [idInstitucion]
        )
      : pool.query(`
          SELECT
            (SELECT COUNT(*)::int FROM institucion WHERE estado = 'ACTIVA') AS entidades,
            (SELECT COUNT(*)::int FROM tramite WHERE estado = 'ACTIVO') AS tramites,
            (SELECT COUNT(*)::int FROM usuario WHERE estado = 'ACTIVO') AS usuarios,
            (SELECT COUNT(*)::int FROM solicitud) AS solicitudes;
        `);

    const actividadPromise = pool.query(`
      SELECT
        COALESCE(u.nombre_usuario, 'Sistema') AS codigo,
        a.operacion AS accion,
        a.entidad_afectada AS modulo,
        a.fecha_hora AS fecha
      FROM auditoria a
      LEFT JOIN usuario u ON u.id_usuario = a.id_usuario
      ORDER BY a.fecha_hora DESC, a.id_auditoria DESC
      LIMIT 5;
    `);

    const [metricasRes, actividadRes] = await Promise.all([
      metricasPromise,
      actividadPromise,
    ]);
    const m = metricasRes.rows[0] || {};

    return {
      etiquetaAlcance: esAlcanceInstitucion
        ? "Administración institucional"
        : "Administración global",
      metricas: [
        {
          etiqueta: esAlcanceInstitucion
            ? "Unidades activas"
            : "Instituciones activas",
          valor: String(m.entidades ?? 0),
          detalle: esAlcanceInstitucion
            ? "Estructura orgánica"
            : "Entidades registradas",
          simbolo: "ADM",
        },
        {
          etiqueta: "Trámites activos",
          valor: String(m.tramites ?? 0),
          detalle: "Catálogo vigente",
          simbolo: "▤",
        },
        {
          etiqueta: "Usuarios activos",
          valor: String(m.usuarios ?? 0),
          detalle: "Cuentas habilitadas",
          simbolo: "✓",
        },
        {
          etiqueta: "Solicitudes totales",
          valor: String(m.solicitudes ?? 0),
          detalle: "Histórico en plataforma",
          simbolo: "◷",
        },
      ],
      actividad: actividadRes.rows.map((row) => ({
        codigo: row.codigo,
        accion: formatearOperacionAuditoria(row.accion),
        modulo: row.modulo,
        fecha: row.fecha,
      })),
    };
  }

  // 4. FUNCIONARIO_INSTITUCIONAL y SUPERVISOR_INSTITUCIONAL
  const condiciones = [];
  const params = [];

  if (idInstitucion) {
    params.push(idInstitucion);
    condiciones.push(`t.id_institucion = $${params.length}`);
  } else if (idUnidad) {
    params.push(idUnidad);
    condiciones.push(`
      t.id_institucion = (
        SELECT id_institucion FROM unidad_organizativa WHERE id_unidad = $${params.length}
      )
    `);
  }

  const whereSql =
    condiciones.length > 0 ? `WHERE ${condiciones.join(" AND ")}` : "";

  const [metricasRes, actividadRes] = await Promise.all([
    pool.query(
      `
        SELECT
          COUNT(*)::int AS total,
          COUNT(*) FILTER (
            WHERE s.estado_actual IN (
              'EN_REVISION', 'EN_CORRECCION', 'APROBADA', 'EN_EMISION'
            )
          )::int AS en_gestion,
          COUNT(*) FILTER (
            WHERE s.estado_actual IN ('FINALIZADA', 'RECHAZADA', 'CANCELADA')
          )::int AS atendidas,
          COUNT(*) FILTER (
            WHERE s.estado_actual IN ('REGISTRADA', 'OBSERVADA', 'PENDIENTE_PAGO')
          )::int AS pendientes
        FROM solicitud s
        INNER JOIN tramite t ON t.id_tramite = s.id_tramite
        ${whereSql};
      `,
      params
    ),
    pool.query(
      `
        SELECT
          s.codigo_solicitud AS codigo,
          h.estado_anterior,
          h.estado_nuevo,
          t.nombre AS modulo,
          h.fecha_operacion AS fecha
        FROM historial_estado h
        INNER JOIN solicitud s ON s.id_solicitud = h.id_solicitud
        INNER JOIN tramite t ON t.id_tramite = s.id_tramite
        ${whereSql}
        ORDER BY h.fecha_operacion DESC, h.id_historial DESC
        LIMIT 5;
      `,
      params
    ),
  ]);

  const m = metricasRes.rows[0] || {};

  return {
    etiquetaAlcance: "Datos en vivo · PostgreSQL",
    metricas: [
      {
        etiqueta: "Solicitudes registradas",
        valor: String(m.total ?? 0),
        detalle: "Total en alcance",
        simbolo: "▤",
      },
      {
        etiqueta: "En gestión",
        valor: String(m.en_gestion ?? 0),
        detalle: "En revisión o proceso",
        simbolo: "◷",
      },
      {
        etiqueta: "Atendidas",
        valor: String(m.atendidas ?? 0),
        detalle: "Concluidas",
        simbolo: "✓",
      },
      {
        etiqueta: "Pendientes",
        valor: String(m.pendientes ?? 0),
        detalle: "Por atender o subsanar",
        simbolo: "!",
      },
    ],
    actividad: actividadRes.rows.map((row) => ({
      codigo: row.codigo,
      accion: formatearAccionEstado(row.estado_anterior, row.estado_nuevo),
      modulo: row.modulo,
      fecha: row.fecha,
    })),
  };
}