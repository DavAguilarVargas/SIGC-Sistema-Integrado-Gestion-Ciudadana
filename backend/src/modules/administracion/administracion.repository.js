import { pool } from "../../config/database.js";

function crearError(mensaje, statusCode = 400) {
  const err = new Error(mensaje);
  err.statusCode = statusCode;
  return err;
}

async function registrarAuditoria(
  client,
  { idUsuario, operacion, entidad, idElemento, detalle }
) {
  await client.query(
    `
      INSERT INTO auditoria (
        id_usuario,
        operacion,
        entidad_afectada,
        id_elemento_afectado,
        detalle
      )
      VALUES ($1, $2, $3, $4, $5);
    `,
    [
      idUsuario,
      operacion,
      entidad,
      idElemento,
      detalle ? JSON.stringify(detalle) : null,
    ]
  );
}

// ============================================================
// INSTITUCIONES
// ============================================================

export async function listarInstituciones({ idInstitucionScope = null } = {}) {
  const params = [];
  let whereSql = "";

  if (idInstitucionScope !== null) {
    params.push(idInstitucionScope);
    whereSql = "WHERE i.id_institucion = $1";
  }

  const res = await pool.query(
    `
      SELECT
        i.id_institucion,
        i.nombre,
        i.sigla,
        i.descripcion,
        i.estado,
        (
          SELECT COUNT(*)::int
          FROM unidad_organizativa uo
          WHERE uo.id_institucion = i.id_institucion
            AND uo.estado = 'ACTIVA'
        ) AS unidades_activas,
        (
          SELECT COUNT(*)::int
          FROM tramite t
          WHERE t.id_institucion = i.id_institucion
            AND t.estado = 'ACTIVO'
        ) AS tramites_activos
      FROM institucion i
      ${whereSql}
      ORDER BY i.nombre ASC;
    `,
    params
  );

  return res.rows;
}

export async function crearInstitucion({
  nombre,
  sigla,
  descripcion = null,
  idUsuarioActor,
}) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const dup = await client.query(
      `SELECT 1 FROM institucion WHERE UPPER(sigla) = UPPER($1) LIMIT 1;`,
      [sigla]
    );
    if (dup.rowCount > 0) {
      throw crearError(`Ya existe una institucion con la sigla "${sigla}".`, 409);
    }

    const insertRes = await client.query(
      `
        INSERT INTO institucion (nombre, sigla, descripcion, estado)
        VALUES ($1, $2, $3, 'ACTIVA')
        RETURNING *;
      `,
      [nombre, sigla.toUpperCase(), descripcion || null]
    );

    const institucion = insertRes.rows[0];

    await registrarAuditoria(client, {
      idUsuario: idUsuarioActor,
      operacion: "CREAR_INSTITUCION",
      entidad: "institucion",
      idElemento: institucion.id_institucion,
      detalle: { nombre: institucion.nombre, sigla: institucion.sigla },
    });

    await client.query("COMMIT");
    return institucion;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function cambiarEstadoInstitucion({
  idInstitucion,
  estado,
  idUsuarioActor,
}) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const upd = await client.query(
      `
        UPDATE institucion
        SET estado = $1
        WHERE id_institucion = $2
        RETURNING *;
      `,
      [estado, idInstitucion]
    );

    if (upd.rowCount === 0) {
      throw crearError("Institucion no encontrada.", 404);
    }

    const institucion = upd.rows[0];

    await registrarAuditoria(client, {
      idUsuario: idUsuarioActor,
      operacion: "ACTUALIZAR_ESTADO_INSTITUCION",
      entidad: "institucion",
      idElemento: institucion.id_institucion,
      detalle: { sigla: institucion.sigla, estado: institucion.estado },
    });

    await client.query("COMMIT");
    return institucion;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

// ============================================================
// UNIDADES ORGANIZATIVAS
// ============================================================

export async function listarUnidades({ idInstitucion = null } = {}) {
  const params = [];
  let whereSql = "";

  if (idInstitucion !== null) {
    params.push(idInstitucion);
    whereSql = "WHERE uo.id_institucion = $1";
  }

  const res = await pool.query(
    `
      SELECT
        uo.id_unidad,
        uo.id_institucion,
        i.nombre AS institucion,
        i.sigla AS sigla_institucion,
        uo.id_unidad_padre,
        padre.nombre AS unidad_padre,
        uo.nombre,
        uo.nivel,
        uo.descripcion,
        uo.estado
      FROM unidad_organizativa uo
      INNER JOIN institucion i
        ON i.id_institucion = uo.id_institucion
      LEFT JOIN unidad_organizativa padre
        ON padre.id_unidad = uo.id_unidad_padre
      ${whereSql}
      ORDER BY i.nombre ASC, uo.nombre ASC;
    `,
    params
  );

  return res.rows;
}

export async function crearUnidad({
  idInstitucion,
  idUnidadPadre = null,
  nombre,
  nivel = null,
  descripcion = null,
  idUsuarioActor,
}) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const instRes = await client.query(
      `SELECT id_institucion FROM institucion WHERE id_institucion = $1;`,
      [idInstitucion]
    );
    if (instRes.rowCount === 0) {
      throw crearError("La institucion seleccionada no existe.", 404);
    }

    if (idUnidadPadre !== null) {
      const padreRes = await client.query(
        `
          SELECT id_unidad
          FROM unidad_organizativa
          WHERE id_unidad = $1
            AND id_institucion = $2;
        `,
        [idUnidadPadre, idInstitucion]
      );
      if (padreRes.rowCount === 0) {
        throw crearError(
          "La unidad padre no pertenece a la institucion seleccionada.",
          400
        );
      }
    }

    const insertRes = await client.query(
      `
        INSERT INTO unidad_organizativa (
          id_institucion,
          id_unidad_padre,
          nombre,
          nivel,
          descripcion,
          estado
        )
        VALUES ($1, $2, $3, $4, $5, 'ACTIVA')
        RETURNING *;
      `,
      [
        idInstitucion,
        idUnidadPadre,
        nombre,
        nivel || null,
        descripcion || null,
      ]
    );

    const unidad = insertRes.rows[0];

    await registrarAuditoria(client, {
      idUsuario: idUsuarioActor,
      operacion: "CREAR_UNIDAD_ORGANIZATIVA",
      entidad: "unidad_organizativa",
      idElemento: unidad.id_unidad,
      detalle: {
        id_institucion: idInstitucion,
        nombre: unidad.nombre,
        nivel: unidad.nivel,
      },
    });

    await client.query("COMMIT");
    return unidad;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function cambiarEstadoUnidad({
  idUnidad,
  estado,
  idInstitucionScope = null,
  idUsuarioActor,
}) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const params = [estado, idUnidad];
    let scopeSql = "";
    if (idInstitucionScope !== null) {
      params.push(idInstitucionScope);
      scopeSql = ` AND id_institucion = $3`;
    }

    const upd = await client.query(
      `
        UPDATE unidad_organizativa
        SET estado = $1
        WHERE id_unidad = $2 ${scopeSql}
        RETURNING *;
      `,
      params
    );

    if (upd.rowCount === 0) {
      throw crearError("Unidad organizativa no encontrada en tu ambito.", 404);
    }

    const unidad = upd.rows[0];

    await registrarAuditoria(client, {
      idUsuario: idUsuarioActor,
      operacion: "ACTUALIZAR_ESTADO_UNIDAD",
      entidad: "unidad_organizativa",
      idElemento: unidad.id_unidad,
      detalle: { nombre: unidad.nombre, estado: unidad.estado },
    });

    await client.query("COMMIT");
    return unidad;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

// ============================================================
// CATALOGO DE TRAMITES
// ============================================================

export async function listarTramitesAdmin({ idInstitucion = null } = {}) {
  const params = [];
  let whereSql = "";

  if (idInstitucion !== null) {
    params.push(idInstitucion);
    whereSql = "WHERE t.id_institucion = $1";
  }

  const res = await pool.query(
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
        t.estado
      FROM tramite t
      INNER JOIN institucion i
        ON i.id_institucion = t.id_institucion
      ${whereSql}
      ORDER BY i.nombre ASC, t.nombre ASC;
    `,
    params
  );

  return res.rows;
}

export async function crearTramite({
  idInstitucion,
  nombre,
  descripcion = null,
  requierePago = false,
  costo = 0,
  plazoDias = null,
  canalesAtencion = null,
  idUsuarioActor,
}) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const instRes = await client.query(
      `SELECT id_institucion FROM institucion WHERE id_institucion = $1;`,
      [idInstitucion]
    );
    if (instRes.rowCount === 0) {
      throw crearError("La institucion seleccionada no existe.", 404);
    }

    const costoFinal = requierePago ? Number(costo) : 0;

    const insertRes = await client.query(
      `
        INSERT INTO tramite (
          id_institucion,
          nombre,
          descripcion,
          costo,
          plazo_dias,
          canales_atencion,
          requiere_pago,
          estado
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, 'ACTIVO')
        RETURNING *;
      `,
      [
        idInstitucion,
        nombre,
        descripcion || null,
        costoFinal,
        plazoDias,
        canalesAtencion || null,
        Boolean(requierePago),
      ]
    );

    const tramite = insertRes.rows[0];

    await registrarAuditoria(client, {
      idUsuario: idUsuarioActor,
      operacion: "CREAR_TRAMITE",
      entidad: "tramite",
      idElemento: tramite.id_tramite,
      detalle: {
        id_institucion: idInstitucion,
        nombre: tramite.nombre,
        requiere_pago: tramite.requiere_pago,
        costo: tramite.costo,
      },
    });

    await client.query("COMMIT");
    return tramite;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function cambiarEstadoTramite({
  idTramite,
  estado,
  idInstitucionScope = null,
  idUsuarioActor,
}) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const params = [estado, idTramite];
    let scopeSql = "";
    if (idInstitucionScope !== null) {
      params.push(idInstitucionScope);
      scopeSql = ` AND id_institucion = $3`;
    }

    const upd = await client.query(
      `
        UPDATE tramite
        SET estado = $1
        WHERE id_tramite = $2 ${scopeSql}
        RETURNING *;
      `,
      params
    );

    if (upd.rowCount === 0) {
      throw crearError("Tramite no encontrado en tu ambito.", 404);
    }

    const tramite = upd.rows[0];

    await registrarAuditoria(client, {
      idUsuario: idUsuarioActor,
      operacion: "ACTUALIZAR_ESTADO_TRAMITE",
      entidad: "tramite",
      idElemento: tramite.id_tramite,
      detalle: { nombre: tramite.nombre, estado: tramite.estado },
    });

    await client.query("COMMIT");
    return tramite;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

// ============================================================
// ROLES, USUARIOS Y FUNCIONARIOS
// ============================================================

export async function listarRolesCatalogo() {
  const res = await pool.query(
    `
      SELECT
        r.id_rol,
        r.nombre,
        r.descripcion,
        COALESCE(
          ARRAY_AGG(p.nombre ORDER BY p.nombre)
            FILTER (WHERE p.id_permiso IS NOT NULL),
          '{}'
        ) AS permisos
      FROM rol r
      LEFT JOIN rol_permiso rp
        ON rp.id_rol = r.id_rol
      LEFT JOIN permiso p
        ON p.id_permiso = rp.id_permiso
      GROUP BY r.id_rol, r.nombre, r.descripcion
      ORDER BY r.id_rol ASC;
    `
  );
  return res.rows;
}

export async function listarUsuariosAdmin({ idInstitucionScope = null } = {}) {
  const params = [];
  let scopeWhere = "";

  if (idInstitucionScope !== null) {
    params.push(idInstitucionScope);
    scopeWhere = `
      WHERE EXISTS (
        SELECT 1
        FROM usuario_rol ur_s
        WHERE ur_s.id_usuario = u.id_usuario
          AND ur_s.id_institucion = $1
      )
      OR EXISTS (
        SELECT 1
        FROM funcionario f_s
        INNER JOIN funcionario_unidad fu_s
          ON fu_s.id_funcionario = f_s.id_funcionario
        INNER JOIN unidad_organizativa uo_s
          ON uo_s.id_unidad = fu_s.id_unidad
        WHERE f_s.id_usuario = u.id_usuario
          AND uo_s.id_institucion = $1
      )
    `;
  }

  const res = await pool.query(
    `
      SELECT
        u.id_usuario,
        u.nombre_usuario,
        u.correo,
        u.estado,
        u.fecha_registro,
        f.id_funcionario,
        f.codigo_funcionario,
        f.cargo,
        f.estado AS estado_funcionario,
        uo.id_unidad,
        uo.nombre AS unidad_actual,
        i_f.sigla AS sigla_institucion_unidad,
        COALESCE(
          (
            SELECT json_agg(
              json_build_object(
                'id_usuario_rol', ur.id_usuario_rol,
                'id_rol', r.id_rol,
                'rol', r.nombre,
                'alcance', ur.alcance,
                'id_institucion', ur.id_institucion,
                'institucion', inst.sigla,
                'id_unidad', ur.id_unidad,
                'unidad', uni.nombre,
                'estado', ur.estado
              )
              ORDER BY ur.id_usuario_rol ASC
            )
            FROM usuario_rol ur
            INNER JOIN rol r
              ON r.id_rol = ur.id_rol
            LEFT JOIN institucion inst
              ON inst.id_institucion = ur.id_institucion
            LEFT JOIN unidad_organizativa uni
              ON uni.id_unidad = ur.id_unidad
            WHERE ur.id_usuario = u.id_usuario
              AND ur.estado = 'ACTIVO'
          ),
          '[]'::json
        ) AS roles_activos
      FROM usuario u
      LEFT JOIN funcionario f
        ON f.id_usuario = u.id_usuario
      LEFT JOIN funcionario_unidad fu
        ON fu.id_funcionario = f.id_funcionario
       AND fu.estado = 'ACTIVO'
      LEFT JOIN unidad_organizativa uo
        ON uo.id_unidad = fu.id_unidad
      LEFT JOIN institucion i_f
        ON i_f.id_institucion = uo.id_institucion
      ${scopeWhere}
      ORDER BY u.id_usuario DESC
      LIMIT 150;
    `,
    params
  );

  return res.rows;
}

export async function crearUsuarioInstitucional({
  nombreUsuario,
  correo,
  claveHash,
  esFuncionario = false,
  codigoFuncionario = null,
  cargo = null,
  idUnidadFuncionario = null,
  idRol = null,
  alcance = "INSTITUCION",
  idInstitucion = null,
  idUnidadRol = null,
  idUsuarioActor,
}) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const dupUser = await client.query(
      `
        SELECT 1
        FROM usuario
        WHERE LOWER(nombre_usuario) = LOWER($1)
           OR LOWER(correo) = LOWER($2)
        LIMIT 1;
      `,
      [nombreUsuario, correo]
    );
    if (dupUser.rowCount > 0) {
      throw crearError(
        "Ya existe un usuario con ese nombre de usuario o correo.",
        409
      );
    }

    const userRes = await client.query(
      `
        INSERT INTO usuario (nombre_usuario, correo, clave_hash, estado)
        VALUES ($1, $2, $3, 'ACTIVO')
        RETURNING id_usuario, nombre_usuario, correo, estado, fecha_registro;
      `,
      [nombreUsuario, correo.toLowerCase(), claveHash]
    );
    const usuario = userRes.rows[0];

    let funcionario = null;
    if (esFuncionario) {
      const dupCod = await client.query(
        `SELECT 1 FROM funcionario WHERE UPPER(codigo_funcionario) = UPPER($1);`,
        [codigoFuncionario]
      );
      if (dupCod.rowCount > 0) {
        throw crearError(
          `El codigo de funcionario "${codigoFuncionario}" ya esta registrado.`,
          409
        );
      }

      const funcRes = await client.query(
        `
          INSERT INTO funcionario (id_usuario, codigo_funcionario, cargo, estado)
          VALUES ($1, $2, $3, 'ACTIVO')
          RETURNING *;
        `,
        [usuario.id_usuario, codigoFuncionario.toUpperCase(), cargo]
      );
      funcionario = funcRes.rows[0];

      if (idUnidadFuncionario !== null) {
        const uniRes = await client.query(
          `SELECT id_unidad FROM unidad_organizativa WHERE id_unidad = $1;`,
          [idUnidadFuncionario]
        );
        if (uniRes.rowCount === 0) {
          throw crearError("La unidad asignada al funcionario no existe.", 404);
        }

        await client.query(
          `
            INSERT INTO funcionario_unidad (id_funcionario, id_unidad, estado)
            VALUES ($1, $2, 'ACTIVO');
          `,
          [funcionario.id_funcionario, idUnidadFuncionario]
        );
      }
    }

    if (idRol !== null) {
      if (alcance === "UNIDAD" && idUnidadRol !== null) {
        const validUni = await client.query(
          `
            SELECT 1
            FROM unidad_organizativa
            WHERE id_unidad = $1
              AND id_institucion = $2;
          `,
          [idUnidadRol, idInstitucion]
        );
        if (validUni.rowCount === 0) {
          throw crearError(
            "La unidad seleccionada no pertenece a la institucion del rol.",
            400
          );
        }
      }

      await client.query(
        `
          INSERT INTO usuario_rol (
            id_usuario,
            id_rol,
            alcance,
            id_institucion,
            id_unidad,
            estado
          )
          VALUES ($1, $2, $3, $4, $5, 'ACTIVO');
        `,
        [
          usuario.id_usuario,
          idRol,
          alcance,
          alcance === "GLOBAL" ? null : idInstitucion,
          alcance === "UNIDAD" ? idUnidadRol : null,
        ]
      );
    }

    await registrarAuditoria(client, {
      idUsuario: idUsuarioActor,
      operacion: "CREAR_USUARIO",
      entidad: "usuario",
      idElemento: usuario.id_usuario,
      detalle: {
        nombre_usuario: usuario.nombre_usuario,
        correo: usuario.correo,
        es_funcionario: esFuncionario,
        id_rol: idRol,
        alcance,
      },
    });

    await client.query("COMMIT");
    return { usuario, funcionario };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function asignarRolUsuario({
  idUsuario,
  idRol,
  alcance,
  idInstitucion = null,
  idUnidad = null,
  idUsuarioActor,
}) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const userRes = await client.query(
      `SELECT id_usuario, nombre_usuario FROM usuario WHERE id_usuario = $1;`,
      [idUsuario]
    );
    if (userRes.rowCount === 0) {
      throw crearError("Usuario no encontrado.", 404);
    }

    const rolRes = await client.query(
      `SELECT id_rol, nombre FROM rol WHERE id_rol = $1;`,
      [idRol]
    );
    if (rolRes.rowCount === 0) {
      throw crearError("Rol no encontrado.", 404);
    }

    const instFinal = alcance === "GLOBAL" ? null : idInstitucion;
    const uniFinal = alcance === "UNIDAD" ? idUnidad : null;

    if (alcance === "UNIDAD") {
      const validUni = await client.query(
        `
          SELECT 1
          FROM unidad_organizativa
          WHERE id_unidad = $1
            AND id_institucion = $2;
        `,
        [uniFinal, instFinal]
      );
      if (validUni.rowCount === 0) {
        throw crearError(
          "La unidad seleccionada no pertenece a la institucion indicada.",
          400
        );
      }
    }

    const dup = await client.query(
      `
        SELECT 1
        FROM usuario_rol
        WHERE id_usuario = $1
          AND id_rol = $2
          AND alcance = $3
          AND estado = 'ACTIVO'
          AND id_institucion IS NOT DISTINCT FROM $4
          AND id_unidad IS NOT DISTINCT FROM $5;
      `,
      [idUsuario, idRol, alcance, instFinal, uniFinal]
    );
    if (dup.rowCount > 0) {
      throw crearError(
        "El usuario ya tiene asignado ese mismo rol y alcance activo.",
        409
      );
    }

    const ins = await client.query(
      `
        INSERT INTO usuario_rol (
          id_usuario,
          id_rol,
          alcance,
          id_institucion,
          id_unidad,
          estado
        )
        VALUES ($1, $2, $3, $4, $5, 'ACTIVO')
        RETURNING *;
      `,
      [idUsuario, idRol, alcance, instFinal, uniFinal]
    );

    const asignacion = ins.rows[0];

    await registrarAuditoria(client, {
      idUsuario: idUsuarioActor,
      operacion: "ASIGNAR_ROL_USUARIO",
      entidad: "usuario_rol",
      idElemento: asignacion.id_usuario_rol,
      detalle: {
        id_usuario: idUsuario,
        rol: rolRes.rows[0].nombre,
        alcance,
        id_institucion: instFinal,
        id_unidad: uniFinal,
      },
    });

    await client.query("COMMIT");
    return asignacion;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function revocarRolUsuario({
  idUsuarioRol,
  idInstitucionScope = null,
  idUsuarioActor,
}) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const params = [idUsuarioRol];
    let scopeSql = "";
    if (idInstitucionScope !== null) {
      params.push(idInstitucionScope);
      scopeSql = ` AND id_institucion = $2`;
    }

    const upd = await client.query(
      `
        UPDATE usuario_rol
        SET estado = 'INACTIVO',
            fecha_fin = CURRENT_TIMESTAMP
        WHERE id_usuario_rol = $1
          AND estado = 'ACTIVO'
          ${scopeSql}
        RETURNING *;
      `,
      params
    );

    if (upd.rowCount === 0) {
      throw crearError(
        "Asignacion de rol activa no encontrada en tu ambito.",
        404
      );
    }

    const revocada = upd.rows[0];

    await registrarAuditoria(client, {
      idUsuario: idUsuarioActor,
      operacion: "REVOCAR_ROL_USUARIO",
      entidad: "usuario_rol",
      idElemento: revocada.id_usuario_rol,
      detalle: {
        id_usuario: revocada.id_usuario,
        id_rol: revocada.id_rol,
      },
    });

    await client.query("COMMIT");
    return revocada;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function cambiarEstadoUsuario({
  idUsuario,
  estado,
  idUsuarioActor,
}) {
  if (Number(idUsuario) === Number(idUsuarioActor) && estado !== "ACTIVO") {
    throw crearError("No puedes desactivar o bloquear tu propio usuario.", 400);
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const upd = await client.query(
      `
        UPDATE usuario
        SET estado = $1
        WHERE id_usuario = $2
        RETURNING id_usuario, nombre_usuario, correo, estado;
      `,
      [estado, idUsuario]
    );

    if (upd.rowCount === 0) {
      throw crearError("Usuario no encontrado.", 404);
    }

    const usuario = upd.rows[0];

    await registrarAuditoria(client, {
      idUsuario: idUsuarioActor,
      operacion: "ACTUALIZAR_ESTADO_USUARIO",
      entidad: "usuario",
      idElemento: usuario.id_usuario,
      detalle: {
        nombre_usuario: usuario.nombre_usuario,
        estado: usuario.estado,
      },
    });

    await client.query("COMMIT");
    return usuario;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}