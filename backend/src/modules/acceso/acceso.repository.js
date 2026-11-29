// ============================================================
// 6. REGISTRO CIUDADANO (SEGIP) Y HOMOLOGACION CIUDADANIA DIGITAL
// ============================================================
import { pool } from "../../config/database.js";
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