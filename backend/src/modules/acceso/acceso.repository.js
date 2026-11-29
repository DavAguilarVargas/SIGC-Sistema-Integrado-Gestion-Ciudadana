// ============================================================
// 6. REGISTRO CIUDADANO (SEGIP) Y HOMOLOGACION CIUDADANIA DIGITAL
// ============================================================
import { pool } from "../../config/database.js";

export async function crearSesion(
  { idUsuario, tokenHash, fechaExpiracion },
  client = pool
) {
  const resultado = await client.query(
    `
      INSERT INTO sesion_usuario (
        id_usuario,
        token_hash,
        fecha_expiracion
      )
      VALUES ($1, $2, $3)
      RETURNING
        id_sesion,
        id_usuario,
        id_usuario_rol_activo,
        fecha_creacion,
        fecha_expiracion,
        ultima_actividad,
        fecha_revocacion;
    `,
    [idUsuario, tokenHash, fechaExpiracion]
  );

  return resultado.rows[0];
}

export async function buscarSesionValida(
  tokenHash,
  inactividadMaximaSegundos,
  client = pool
) {
  const resultado = await client.query(
    `
      SELECT
        s.id_sesion,
        s.id_usuario,
        s.id_usuario_rol_activo,
        s.fecha_creacion,
        s.fecha_expiracion,
        s.ultima_actividad,
        s.fecha_revocacion,
        u.nombre_usuario,
        u.correo,
        u.estado AS estado_usuario,
        CASE
          WHEN s.id_usuario_rol_activo IS NOT NULL THEN json_build_object(
            'id_usuario_rol', ur.id_usuario_rol,
            'id_rol', ur.id_rol,
            'rol', r.nombre,
            'alcance', ur.alcance,
            'id_institucion', ur.id_institucion,
            'institucion', i.nombre,
            'sigla_institucion', i.sigla,
            'id_unidad', ur.id_unidad,
            'unidad', uo.nombre
          )
          ELSE NULL
        END AS contexto_activo
      FROM sesion_usuario s
      INNER JOIN usuario u
        ON u.id_usuario = s.id_usuario
      LEFT JOIN usuario_rol ur
        ON ur.id_usuario_rol = s.id_usuario_rol_activo
       AND ur.id_usuario = s.id_usuario
       AND ur.estado = 'ACTIVO'
       AND (ur.fecha_fin IS NULL OR ur.fecha_fin > CURRENT_TIMESTAMP)
      LEFT JOIN rol r
        ON r.id_rol = ur.id_rol
      LEFT JOIN institucion i
        ON i.id_institucion = ur.id_institucion
      LEFT JOIN unidad_organizativa uo
        ON uo.id_unidad = ur.id_unidad
      WHERE s.token_hash = $1
        AND u.estado = 'ACTIVO'
        AND s.fecha_revocacion IS NULL
        AND s.fecha_expiracion > CURRENT_TIMESTAMP
        AND EXTRACT(EPOCH FROM (CURRENT_TIMESTAMP - s.ultima_actividad)) <= $2
      LIMIT 1;
    `,
    [tokenHash, inactividadMaximaSegundos]
  );

  return resultado.rows[0] || null;
}

export async function actualizarActividad(
  idSesion,
  idUsuario,
  inactividadMaximaSegundos,
  client = pool
) {
  const resultado = await client.query(
    `
      UPDATE sesion_usuario
      SET ultima_actividad = CURRENT_TIMESTAMP
      WHERE id_sesion = $1
        AND id_usuario = $2
        AND fecha_revocacion IS NULL
        AND fecha_expiracion > CURRENT_TIMESTAMP
        AND EXTRACT(EPOCH FROM (CURRENT_TIMESTAMP - ultima_actividad)) <= $3
      RETURNING
        id_sesion,
        ultima_actividad;
    `,
    [idSesion, idUsuario, inactividadMaximaSegundos]
  );

  return resultado.rows[0] || null;
}

export async function obtenerContextosDisponibles(idUsuario, client = pool) {
  const resultado = await client.query(
    `
      SELECT
        ur.id_usuario_rol,
        ur.id_rol,
        r.nombre AS rol,
        r.descripcion AS descripcion_rol,
        ur.alcance,
        ur.id_institucion,
        i.nombre AS institucion,
        i.sigla AS sigla_institucion,
        ur.id_unidad,
        uo.nombre AS unidad,
        EXISTS (
          SELECT 1
          FROM funcionario f
          WHERE f.id_usuario = ur.id_usuario
            AND f.estado = 'ACTIVO'
        ) AS tiene_perfil_funcionario
      FROM usuario_rol ur
      INNER JOIN rol r
        ON r.id_rol = ur.id_rol
      LEFT JOIN institucion i
        ON i.id_institucion = ur.id_institucion
      LEFT JOIN unidad_organizativa uo
        ON uo.id_unidad = ur.id_unidad
      WHERE ur.id_usuario = $1
        AND ur.estado = 'ACTIVO'
        AND (ur.fecha_fin IS NULL OR ur.fecha_fin > CURRENT_TIMESTAMP)
      ORDER BY ur.id_usuario_rol ASC;
    `,
    [idUsuario]
  );

  return resultado.rows;
}

export async function obtenerPermisosContexto(
  idUsuario,
  idUsuarioRol,
  client = pool
) {
  const resultado = await client.query(
    `
      SELECT DISTINCT
        p.id_permiso,
        p.nombre,
        p.descripcion
      FROM usuario_rol ur
      INNER JOIN rol_permiso rp
        ON rp.id_rol = ur.id_rol
      INNER JOIN permiso p
        ON p.id_permiso = rp.id_permiso
      WHERE ur.id_usuario = $1
        AND ur.id_usuario_rol = $2
        AND ur.estado = 'ACTIVO'
        AND (ur.fecha_fin IS NULL OR ur.fecha_fin > CURRENT_TIMESTAMP)
      ORDER BY p.nombre ASC;
    `,
    [idUsuario, idUsuarioRol]
  );

  return resultado.rows;
}

export async function seleccionarContexto(
  idSesion,
  idUsuario,
  idUsuarioRol,
  client = pool
) {
  const resultado = await client.query(
    `
      UPDATE sesion_usuario s
      SET
        id_usuario_rol_activo = ur.id_usuario_rol,
        ultima_actividad = CURRENT_TIMESTAMP
      FROM usuario_rol ur
      WHERE s.id_sesion = $1
        AND s.id_usuario = $2
        AND s.fecha_revocacion IS NULL
        AND s.fecha_expiracion > CURRENT_TIMESTAMP
        AND ur.id_usuario_rol = $3
        AND ur.id_usuario = $2
        AND ur.estado = 'ACTIVO'
        AND (ur.fecha_fin IS NULL OR ur.fecha_fin > CURRENT_TIMESTAMP)
      RETURNING
        s.id_sesion,
        s.id_usuario_rol_activo,
        s.ultima_actividad;
    `,
    [idSesion, idUsuario, idUsuarioRol]
  );

  return resultado.rows[0] || null;
}

export async function revocarSesion(idSesion, idUsuario, client = pool) {
  const resultado = await client.query(
    `
      UPDATE sesion_usuario
      SET fecha_revocacion = CURRENT_TIMESTAMP
      WHERE id_sesion = $1
        AND id_usuario = $2
        AND fecha_revocacion IS NULL
      RETURNING
        id_sesion,
        fecha_revocacion;
    `,
    [idSesion, idUsuario]
  );

  return resultado.rows[0] || null;
}
export async function buscarUsuarioPorIdentificador(identificador, client = pool) {
  const resultado = await client.query(
    `
      SELECT
        u.id_usuario,
        u.nombre_usuario,
        u.correo,
        u.clave_hash,
        u.estado,
        EXISTS (
          SELECT 1
          FROM ciudadano c
          WHERE c.id_usuario = u.id_usuario
        ) AS tiene_perfil_ciudadano,
        EXISTS (
          SELECT 1
          FROM funcionario f
          WHERE f.id_usuario = u.id_usuario
        ) AS tiene_perfil_funcionario
      FROM usuario u
      WHERE LOWER(TRIM(u.nombre_usuario)) = LOWER(TRIM($1))
         OR LOWER(TRIM(u.correo)) = LOWER(TRIM($1))
      LIMIT 1;
    `,
    [identificador]
  );

  return resultado.rows[0] || null;
}
export async function buscarCiudadanoPorDocumento(numeroDocumento, client = pool) {
  const resultado = await client.query(
    `
      SELECT
        c.id_ciudadano,
        c.id_usuario,
        c.numero_documento,
        c.nombres,
        c.apellidos,
        c.fecha_nacimiento,
        u.nombre_usuario,
        u.correo,
        u.estado AS estado_usuario
      FROM ciudadano c
      INNER JOIN usuario u
        ON u.id_usuario = c.id_usuario
      WHERE UPPER(TRIM(c.numero_documento)) = UPPER(TRIM($1))
      LIMIT 1;
    `,
    [numeroDocumento]
  );

  return resultado.rows[0] || null;
}

export async function verificarDisponibilidadCuenta(
  { nombreUsuario, correo, numeroDocumento },
  client
) {
  const resultado = await client.query(
    `
      SELECT
        EXISTS (
          SELECT 1 FROM usuario WHERE LOWER(nombre_usuario) = LOWER($1)
        ) AS usuario_existe,
        EXISTS (
          SELECT 1 FROM usuario WHERE LOWER(correo) = LOWER($2)
        ) AS correo_existe,
        EXISTS (
          SELECT 1 FROM ciudadano WHERE UPPER(numero_documento) = UPPER($3)
        ) AS documento_existe;
    `,
    [nombreUsuario, correo, numeroDocumento]
  );

  return resultado.rows[0];
}

export async function registrarCuentaCiudadana(
  {
    nombreUsuario,
    correo,
    claveHash,
    numeroDocumento,
    nombres,
    apellidos,
    fechaNacimiento,
    fuenteVerificacion,
  },
  client
) {
  const rolCiudadanoRes = await client.query(
    `
      SELECT id_rol
      FROM rol
      WHERE nombre = 'CIUDADANO'
      LIMIT 1;
    `
  );

  if (!rolCiudadanoRes.rowCount) {
    const err = new Error(
      "No se encontro el rol CIUDADANO configurado en la base de datos."
    );
    err.statusCode = 500;
    throw err;
  }

  const idRolCiudadano = rolCiudadanoRes.rows[0].id_rol;

  const usuarioRes = await client.query(
    `
      INSERT INTO usuario (
        nombre_usuario,
        correo,
        clave_hash,
        estado
      )
      VALUES ($1, $2, $3, 'ACTIVO')
      RETURNING
        id_usuario,
        nombre_usuario,
        correo,
        estado,
        fecha_registro;
    `,
    [nombreUsuario, correo, claveHash]
  );

  const usuario = usuarioRes.rows[0];

  const ciudadanoRes = await client.query(
    `
      INSERT INTO ciudadano (
        id_usuario,
        numero_documento,
        nombres,
        apellidos,
        fecha_nacimiento
      )
      VALUES ($1, $2, $3, $4, $5::date)
      RETURNING
        id_ciudadano,
        id_usuario,
        numero_documento,
        nombres,
        apellidos,
        fecha_nacimiento;
    `,
    [
      usuario.id_usuario,
      numeroDocumento,
      nombres,
      apellidos,
      fechaNacimiento,
    ]
  );

  const ciudadano = ciudadanoRes.rows[0];

  const asignacionRes = await client.query(
    `
      INSERT INTO usuario_rol (
        id_usuario,
        id_rol,
        estado,
        alcance,
        id_institucion,
        id_unidad
      )
      VALUES ($1, $2, 'ACTIVO', 'GLOBAL', NULL, NULL)
      RETURNING id_usuario_rol;
    `,
    [usuario.id_usuario, idRolCiudadano]
  );

  await client.query(
    `
      INSERT INTO auditoria (
        id_usuario,
        operacion,
        entidad_afectada,
        id_elemento_afectado,
        detalle
      )
      VALUES ($1, 'REGISTRO_CIUDADANO_SEGIP', 'ciudadano', $2, $3);
    `,
    [
      usuario.id_usuario,
      ciudadano.id_ciudadano,
      JSON.stringify({
        numero_documento: numeroDocumento,
        fuente: fuenteVerificacion,
      }),
    ]
  );

  return {
    usuario,
    ciudadano,
    id_usuario_rol: asignacionRes.rows[0].id_usuario_rol,
  };
}

export async function registrarAuditoriaAcceso(
  { idUsuario, operacion, entidadAfectada, idElementoAfectado, detalle },
  client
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
      entidadAfectada,
      idElementoAfectado ?? null,
      typeof detalle === "string" ? detalle : JSON.stringify(detalle),
    ]
  );
}