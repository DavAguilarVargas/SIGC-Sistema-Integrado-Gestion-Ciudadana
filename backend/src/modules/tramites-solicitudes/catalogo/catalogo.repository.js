
import { pool } from "../../../config/database.js";

// Obtener todas las instituciones activas.
export async function listarInstituciones() {
  const resultado = await pool.query(`
    SELECT
      id_institucion,
      nombre,
      sigla,
      descripcion
    FROM institucion
    WHERE estado = 'ACTIVA'
    ORDER BY nombre;
  `);

  return resultado.rows;
}

// Obtener una institución activa por su identificador.
export async function obtenerInstitucionPorId(idInstitucion) {
  const resultado = await pool.query(
    `
      SELECT
        id_institucion,
        nombre,
        sigla,
        descripcion
      FROM institucion
      WHERE id_institucion = $1
        AND estado = 'ACTIVA';
    `,
    [idInstitucion]
  );

  return resultado.rows[0] || null;
}

// Obtener las unidades organizativas activas de una institución.
export async function listarUnidadesPorInstitucion(idInstitucion) {
  const resultado = await pool.query(
    `
      SELECT
        u.id_unidad,
        u.id_institucion,
        u.id_unidad_padre,
        u.nombre,
        u.nivel,
        u.descripcion
      FROM unidad_organizativa u
      INNER JOIN institucion i
        ON i.id_institucion = u.id_institucion
      WHERE u.id_institucion = $1
        AND u.estado = 'ACTIVA'
        AND i.estado = 'ACTIVA'
      ORDER BY u.id_unidad_padre NULLS FIRST, u.nombre;
    `,
    [idInstitucion]
  );

  return resultado.rows;
}

// Obtener trámites activos.
// Permite filtrar por institución y nombre o descripción.
export async function listarTramites({
  idInstitucion = null,
  busqueda = null,
} = {}) {
  const resultado = await pool.query(
    `
      SELECT
        t.id_tramite,
        t.id_institucion,
        i.nombre AS institucion,
        i.sigla AS sigla_institucion,
        t.nombre,
        t.descripcion,
        t.costo,
        t.plazo_dias,
        t.canales_atencion,
        t.requiere_pago
      FROM tramite t
      INNER JOIN institucion i
        ON i.id_institucion = t.id_institucion
      WHERE t.estado = 'ACTIVO'
        AND i.estado = 'ACTIVA'
        AND ($1::integer IS NULL OR t.id_institucion = $1)
        AND (
          $2::text IS NULL
          OR t.nombre ILIKE '%' || $2 || '%'
          OR t.descripcion ILIKE '%' || $2 || '%'
        )
      ORDER BY i.nombre, t.nombre;
    `,
    [idInstitucion, busqueda]
  );

  return resultado.rows;
}

// Obtener el detalle de un trámite activo,
// incluyendo sus requisitos y mecanismos de autenticación.
export async function obtenerTramitePorId(idTramite) {
  const resultado = await pool.query(
    `
      SELECT
        t.id_tramite,
        t.id_institucion,
        i.nombre AS institucion,
        i.sigla AS sigla_institucion,
        t.nombre,
        t.descripcion,
        t.costo,
        t.plazo_dias,
        t.canales_atencion,
        t.requiere_pago,

        COALESCE(
          (
            SELECT jsonb_agg(
              jsonb_build_object(
                'id_requisito', r.id_requisito,
                'nombre', r.nombre,
                'descripcion', r.descripcion,
                'tipo', r.tipo,
                'obligatorio', tr.obligatorio,
                'observaciones', tr.observaciones
              )
              ORDER BY r.nombre
            )
            FROM tramite_requisito tr
            INNER JOIN requisito r
              ON r.id_requisito = tr.id_requisito
            WHERE tr.id_tramite = t.id_tramite
          ),
          '[]'::jsonb
        ) AS requisitos,

        COALESCE(
          (
            SELECT jsonb_agg(
              jsonb_build_object(
                'id_mecanismo', ma.id_mecanismo,
                'nombre', ma.nombre,
                'descripcion', ma.descripcion,
                'nivel_verificacion', ta.nivel_verificacion
              )
              ORDER BY ma.nombre
            )
            FROM tramite_autenticacion ta
            INNER JOIN mecanismo_autenticacion ma
              ON ma.id_mecanismo = ta.id_mecanismo
            WHERE ta.id_tramite = t.id_tramite
              AND ma.estado = 'ACTIVO'
          ),
          '[]'::jsonb
        ) AS mecanismos_autenticacion

      FROM tramite t
      INNER JOIN institucion i
        ON i.id_institucion = t.id_institucion
      WHERE t.id_tramite = $1
        AND t.estado = 'ACTIVO'
        AND i.estado = 'ACTIVA';
    `,
    [idTramite]
  );

  return resultado.rows[0] || null;
}
