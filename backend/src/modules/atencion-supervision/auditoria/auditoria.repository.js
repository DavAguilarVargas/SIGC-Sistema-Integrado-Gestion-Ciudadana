import { pool } from "../../../config/database.js";

export async function listarRegistrosAuditoria({
  operacion = "",
  entidadAfectada = "",
  limite = 25,
  desplazamiento = 0,
}) {
  const condiciones = [];
  const valores = [];
  let idx = 1;

  if (operacion && operacion.trim() !== "") {
    condiciones.push(`a.operacion ILIKE $${idx}`);
    valores.push(`%${operacion.trim()}%`);
    idx += 1;
  }

  if (entidadAfectada && entidadAfectada.trim() !== "") {
    condiciones.push(`a.entidad_afectada ILIKE $${idx}`);
    valores.push(`%${entidadAfectada.trim()}%`);
    idx += 1;
  }

  const whereSql =
    condiciones.length > 0 ? `WHERE ${condiciones.join(" AND ")}` : "";

  const countRes = await pool.query(
    `
      SELECT COUNT(*)::int AS total
      FROM auditoria a
      ${whereSql};
    `,
    valores
  );

  const total = countRes.rows[0]?.total ?? 0;

  const dataRes = await pool.query(
    `
      SELECT
        a.*,
        u.nombre_usuario
      FROM auditoria a
      LEFT JOIN usuario u
        ON u.id_usuario = a.id_usuario
      ${whereSql}
      ORDER BY a.fecha_hora DESC, a.id_auditoria DESC
      LIMIT $${idx} OFFSET $${idx + 1};
    `,
    [...valores, limite, desplazamiento]
  );

  return {
    items: dataRes.rows,
    paginacion: {
      total,
      limite,
      desplazamiento,
    },
  };
}