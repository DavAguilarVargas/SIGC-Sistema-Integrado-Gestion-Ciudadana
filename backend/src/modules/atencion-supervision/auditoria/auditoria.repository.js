export async function listarRegistrosAuditoria({
  operacion = "",
  entidadAfectada = "",
  limite = 25,
  desplazamiento = 0,
  client,
}) {
  if (!client || typeof client.query !== "function") {
    throw new TypeError(
      "La consulta de auditoria requiere un cliente PostgreSQL transaccional."
    );
  }

  const condiciones = [];
  const valores = [];
  let idx = 1;

  if (operacion !== "") {
    condiciones.push(`a.operacion ILIKE $${idx}`);
    valores.push(`%${operacion}%`);
    idx += 1;
  }

  if (entidadAfectada !== "") {
    condiciones.push(`a.entidad_afectada ILIKE $${idx}`);
    valores.push(`%${entidadAfectada}%`);
    idx += 1;
  }

  const whereSql =
    condiciones.length > 0
      ? `WHERE ${condiciones.join(" AND ")}`
      : "";

  // El conteo y el listado utilizan la misma conexion y transaccion.
  const countRes = await client.query(
    `
      SELECT COUNT(*)::int AS total
      FROM auditoria a
      ${whereSql};
    `,
    valores
  );

  const total = countRes.rows[0]?.total ?? 0;

  const dataRes = await client.query(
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
