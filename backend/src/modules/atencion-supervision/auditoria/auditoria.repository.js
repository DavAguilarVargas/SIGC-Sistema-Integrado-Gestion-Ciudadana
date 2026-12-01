export async function listarRegistrosAuditoria({
  operacion = "",
  entidadAfectada = "",
  usuario = "",
  fechaDesde = "",
  fechaHasta = "",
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

  if (usuario !== "") {
    condiciones.push(
      `(u.nombre_usuario ILIKE $${idx} OR u.correo ILIKE $${idx} OR CAST(a.id_usuario AS TEXT) = $${idx + 1})`
    );
    valores.push(`%${usuario}%`, usuario);
    idx += 2;
  }

  if (fechaDesde !== "") {
    condiciones.push(`a.fecha_hora >= $${idx}::date`);
    valores.push(fechaDesde);
    idx += 1;
  }

  if (fechaHasta !== "") {
    condiciones.push(`a.fecha_hora < ($${idx}::date + INTERVAL '1 day')`);
    valores.push(fechaHasta);
    idx += 1;
  }

  const whereSql =
    condiciones.length > 0 ? `WHERE ${condiciones.join(" AND ")}` : "";

  const countRes = await client.query(
    `
      SELECT COUNT(*)::int AS total
      FROM auditoria a
      LEFT JOIN usuario u
        ON u.id_usuario = a.id_usuario
      ${whereSql};
    `,
    valores
  );

  const total = countRes.rows[0]?.total ?? 0;

  const dataRes = await client.query(
    `
      SELECT
        a.*,
        u.nombre_usuario,
        u.correo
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