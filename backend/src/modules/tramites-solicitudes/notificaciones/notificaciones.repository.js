import { pool } from "../../../config/database.js";

// Notificaciones del usuario autenticado. Se consideran no leidas
// las que no estan en estado LEIDA (PENDIENTE o ENVIADA).
export async function listarNotificaciones(idUsuario, { limite, soloNoLeidas }) {
  const lista = await pool.query(
    `
      SELECT
        n.id_notificacion,
        n.id_solicitud,
        s.codigo_solicitud,
        n.tipo,
        n.mensaje,
        n.fecha_generacion,
        n.estado,
        (n.estado <> 'LEIDA') AS no_leida
      FROM notificacion n
      LEFT JOIN solicitud s
        ON s.id_solicitud = n.id_solicitud
      WHERE n.id_usuario = $1
        AND ($2::boolean = FALSE OR n.estado <> 'LEIDA')
      ORDER BY n.fecha_generacion DESC, n.id_notificacion DESC
      LIMIT $3;
    `,
    [idUsuario, soloNoLeidas, limite]
  );

  const conteo = await pool.query(
    `
      SELECT COUNT(*)::int AS no_leidas
      FROM notificacion
      WHERE id_usuario = $1
        AND estado <> 'LEIDA';
    `,
    [idUsuario]
  );

  return {
    items: lista.rows,
    no_leidas: conteo.rows[0].no_leidas,
  };
}

// Solo puede marcar una notificacion su propietario. Es idempotente.
export async function marcarLeida(idUsuario, idNotificacion) {
  const resultado = await pool.query(
    `
      UPDATE notificacion
      SET estado = 'LEIDA'
      WHERE id_notificacion = $1
        AND id_usuario = $2
      RETURNING id_notificacion, estado;
    `,
    [idNotificacion, idUsuario]
  );

  return resultado.rows[0] ?? null;
}

export async function marcarTodasLeidas(idUsuario) {
  const resultado = await pool.query(
    `
      UPDATE notificacion
      SET estado = 'LEIDA'
      WHERE id_usuario = $1
        AND estado <> 'LEIDA'
      RETURNING id_notificacion;
    `,
    [idUsuario]
  );

  return resultado.rowCount;
}
