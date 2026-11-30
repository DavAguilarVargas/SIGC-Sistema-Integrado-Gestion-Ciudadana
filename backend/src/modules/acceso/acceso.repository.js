import { pool } from "../../config/database.js";

// ============================================================
// 1. SESIONES
// ============================================================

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
          WHEN ur.id_usuario_rol IS NOT NULL THEN json_build_object(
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

// ============================================================
// 2. CONTEXTOS Y PERMISOS
// ============================================================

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

// ============================================================
// 3. USUARIOS Y CIUDADANOS
// ============================================================

export async function existeNombreUsuario(nombreUsuario, client = pool) {
  const resultado = await client.query(
    `
      SELECT (
        EXISTS (
          SELECT 1
          FROM usuario
          WHERE LOWER(TRIM(nombre_usuario)) = LOWER(TRIM($1))
        )
        OR EXISTS (
          SELECT 1
          FROM registro_ciudadano_pendiente
          WHERE LOWER(TRIM(nombre_usuario)) = LOWER(TRIM($1))
            AND consumido = FALSE
            AND fecha_expiracion > CURRENT_TIMESTAMP
        )
      ) AS existe;
    `,
    [nombreUsuario]
  );

  return Boolean(resultado.rows[0]?.existe);
}

export async function buscarUsuarioPorIdentificador(
  identificador,
  client = pool
) {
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

export async function buscarCiudadanoPorDocumento(
  numeroDocumento,
  client = pool
) {
  const resultado = await client.query(
    `
      SELECT
        c.id_ciudadano,
        c.id_usuario,
        c.numero_documento,
        c.nombres,
        c.apellidos,
        c.fecha_nacimiento,
        c.celular,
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

export async function verificarCiudadanoSimulador(ci, client = pool) {
  const { rows } = await client.query(
    `
      SELECT
        u.id_usuario,
        u.correo,
        u.estado,
        c.id_ciudadano,
        c.numero_documento,
        c.numero_documento AS ci,
        c.nombres,
        c.apellidos
      FROM ciudadano c
      INNER JOIN usuario u
        ON u.id_usuario = c.id_usuario
      WHERE UPPER(TRIM(c.numero_documento)) = UPPER(TRIM($1))
      LIMIT 1;
    `,
    [String(ci || "").trim()]
  );

  if (rows.length === 0) {
    const error = new Error(
      "Acceso bloqueado: el ciudadano no está registrado en el sistema."
    );
    error.statusCode = 403;
    error.code = "CIUDADANO_NO_REGISTRADO";
    throw error;
  }

  const ciudadano = rows[0];

  if (ciudadano.estado !== "ACTIVO") {
    const error = new Error(
      "Acceso bloqueado: la cuenta del ciudadano no está activa."
    );
    error.statusCode = 403;
    error.code = "CUENTA_INACTIVA";
    throw error;
  }

  return ciudadano;
}

// ============================================================
// 4. REGISTRO CIUDADANO (SEGIP) Y AUDITORIA DE ACCESO
// ============================================================

export async function verificarDisponibilidadCuenta(
  { nombreUsuario, correo, numeroDocumento, celular },
  client = pool
) {
  const resultado = await client.query(
    `
      SELECT
        (
          EXISTS (
            SELECT 1 FROM usuario
            WHERE LOWER(TRIM(nombre_usuario)) = LOWER(TRIM($1))
          )
          OR EXISTS (
            SELECT 1 FROM registro_ciudadano_pendiente
            WHERE LOWER(TRIM(nombre_usuario)) = LOWER(TRIM($1))
              AND UPPER(TRIM(numero_documento)) <> UPPER(TRIM($3))
              AND consumido = FALSE
              AND fecha_expiracion > CURRENT_TIMESTAMP
          )
        ) AS usuario_existe,
        (
          EXISTS (
            SELECT 1 FROM usuario
            WHERE LOWER(TRIM(correo)) = LOWER(TRIM($2))
          )
          OR EXISTS (
            SELECT 1 FROM registro_ciudadano_pendiente
            WHERE LOWER(TRIM(correo)) = LOWER(TRIM($2))
              AND UPPER(TRIM(numero_documento)) <> UPPER(TRIM($3))
              AND consumido = FALSE
              AND fecha_expiracion > CURRENT_TIMESTAMP
          )
        ) AS correo_existe,
        EXISTS (
          SELECT 1 FROM ciudadano
          WHERE UPPER(TRIM(numero_documento)) = UPPER(TRIM($3))
        ) AS documento_existe,
        (
          $4::varchar IS NOT NULL
          AND (
            EXISTS (
              SELECT 1 FROM ciudadano
              WHERE TRIM(celular) = TRIM($4)
            )
            OR EXISTS (
              SELECT 1 FROM registro_ciudadano_pendiente
              WHERE TRIM(celular) = TRIM($4)
                AND UPPER(TRIM(numero_documento)) <> UPPER(TRIM($3))
                AND consumido = FALSE
                AND fecha_expiracion > CURRENT_TIMESTAMP
            )
          )
        ) AS celular_existe;
    `,
    [nombreUsuario, correo, numeroDocumento, celular ?? null]
  );

  return resultado.rows[0];
}

export async function registrarCuentaCiudadana(
  {
    nombreUsuario,
    correo,
    celular,
    claveHash,
    numeroDocumento,
    nombres,
    apellidos,
    fechaNacimiento,
    fuenteVerificacion,
    evidenciaBiometricaHash = null,
    evidenciaBiometricaRuta = null,
  },
  client = pool
) {
  const rolCiudadanoRes = await client.query(
    `SELECT id_rol FROM rol WHERE nombre = 'CIUDADANO' LIMIT 1;`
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
      INSERT INTO usuario (nombre_usuario, correo, clave_hash, estado)
      VALUES ($1, $2, $3, 'ACTIVO')
      RETURNING id_usuario, nombre_usuario, correo, estado, fecha_registro;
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
        fecha_nacimiento,
        celular,
        evidencia_biometrica_hash,
        evidencia_biometrica_ruta
      )
      VALUES ($1, $2, $3, $4, $5::date, $6, $7, $8)
      RETURNING
        id_ciudadano,
        id_usuario,
        numero_documento,
        nombres,
        apellidos,
        fecha_nacimiento,
        celular;
    `,
    [
      usuario.id_usuario,
      numeroDocumento,
      nombres,
      apellidos,
      fechaNacimiento,
      celular,
      evidenciaBiometricaHash,
      evidenciaBiometricaRuta,
    ]
  );

  const ciudadano = ciudadanoRes.rows[0];

  const asignacionRes = await client.query(
    `
      INSERT INTO usuario_rol (
        id_usuario, id_rol, estado, alcance, id_institucion, id_unidad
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
      VALUES ($1, 'REGISTRO_CIUDADANO_BIOMETRICO', 'ciudadano', $2, $3);
    `,
    [
      usuario.id_usuario,
      ciudadano.id_ciudadano,
      JSON.stringify({
        numero_documento: numeroDocumento,
        celular,
        fuente: fuenteVerificacion,
        evidencia_sha256: evidenciaBiometricaHash,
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
  client = pool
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

// ============================================================
// 5. SOLICITUDES PENDIENTES DE REGISTRO
// ============================================================

export async function contarIntentosRegistroRecientes(
  { numeroDocumento, ipOrigen },
  client = pool
) {
  const resultado = await client.query(
    `
      SELECT
        COUNT(*) FILTER (WHERE UPPER(TRIM(numero_documento)) = UPPER(TRIM($1)))::int AS intentos_ci,
        COUNT(*) FILTER (WHERE ip_origen = $2::inet)::int AS intentos_ip
      FROM registro_ciudadano_pendiente
      WHERE fecha_creacion >= NOW() - INTERVAL '15 minutes';
    `,
    [numeroDocumento, ipOrigen]
  );

  return resultado.rows[0];
}

export async function crearSolicitudRegistroPendiente(
  {
    numeroDocumento,
    nombres,
    apellidos,
    fechaNacimiento,
    fuenteVerificacion,
    nombreUsuario,
    correo,
    celular,
    claveHash,
    ipOrigen,
    minutosVigencia = 15,
  },
  client = pool
) {
  await client.query(
    `
      UPDATE registro_ciudadano_pendiente
      SET consumido = TRUE
      WHERE UPPER(TRIM(numero_documento)) = UPPER(TRIM($1))
        AND consumido = FALSE;
    `,
    [numeroDocumento]
  );

  const resultado = await client.query(
    `
      INSERT INTO registro_ciudadano_pendiente (
        numero_documento,
        nombres,
        apellidos,
        fecha_nacimiento,
        fuente_verificacion,
        nombre_usuario,
        correo,
        celular,
        clave_hash,
        otp_hash,
        ip_origen,
        fecha_expiracion
      )
      VALUES (
        $1, $2, $3, $4::date, $5, $6, $7, $8, $9, NULL, $10::inet,
        NOW() + ($11 * INTERVAL '1 minute')
      )
      RETURNING id_solicitud, fecha_expiracion;
    `,
    [
      numeroDocumento,
      nombres,
      apellidos,
      fechaNacimiento,
      fuenteVerificacion,
      nombreUsuario,
      correo,
      celular,
      claveHash,
      ipOrigen,
      minutosVigencia,
    ]
  );

  return resultado.rows[0];
}

export async function obtenerSolicitudRegistroPendiente(
  idSolicitud,
  client = pool
) {
  const resultado = await client.query(
    `
      SELECT *
      FROM registro_ciudadano_pendiente
      WHERE id_solicitud = $1::uuid
      FOR UPDATE;
    `,
    [idSolicitud]
  );

  return resultado.rows[0] || null;
}

export async function registrarIntentoOtpFallido(idSolicitud, client = pool) {
  const resultado = await client.query(
    `
      UPDATE registro_ciudadano_pendiente
      SET
        intentos_otp = intentos_otp + 1,
        consumido = CASE WHEN intentos_otp + 1 >= 3 THEN TRUE ELSE consumido END
      WHERE id_solicitud = $1::uuid
      RETURNING intentos_otp, consumido;
    `,
    [idSolicitud]
  );

  return resultado.rows[0] || null;
}

export async function marcarSolicitudConsumida(idSolicitud, client = pool) {
  await client.query(
    `
      UPDATE registro_ciudadano_pendiente
      SET consumido = TRUE
      WHERE id_solicitud = $1::uuid;
    `,
    [idSolicitud]
  );
}

// ============================================================
// 6. DESAFIOS DE AUTENTICACION EN 2 PASOS (CIUDADANIA DIGITAL)
// ============================================================

export async function contarDesafiosAuthRecientes(
  { numeroDocumento, ipOrigen },
  client = pool
) {
  const resultado = await client.query(
    `
      SELECT
        COUNT(*) FILTER (WHERE UPPER(TRIM(numero_documento)) = UPPER(TRIM($1)))::int AS intentos_ci,
        COUNT(*) FILTER (WHERE ip_origen = $2::inet)::int AS intentos_ip
      FROM desafio_autenticacion
      WHERE fecha_creacion >= NOW() - INTERVAL '15 minutes';
    `,
    [numeroDocumento, ipOrigen]
  );

  return resultado.rows[0];
}

export async function crearDesafioAutenticacion(
  {
    idUsuario = null,
    idCiudadano = null,
    numeroDocumento,
    identificadorCd,
    nivelVerificacion,
    celularDestino,
    nombres = null,
    apellidos = null,
    fechaNacimiento = null,
    correoCd = null,
    otpHash,
    ipOrigen,
    minutosVigencia = 5,
  },
  client = pool
) {
  await client.query(
    `
      UPDATE desafio_autenticacion
      SET consumido = TRUE
      WHERE UPPER(TRIM(numero_documento)) = UPPER(TRIM($1))
        AND consumido = FALSE;
    `,
    [numeroDocumento]
  );

  const resultado = await client.query(
    `
      INSERT INTO desafio_autenticacion (
        id_usuario,
        id_ciudadano,
        numero_documento,
        identificador_cd,
        nivel_verificacion,
        celular_destino,
        nombres,
        apellidos,
        fecha_nacimiento,
        correo_cd,
        otp_hash,
        ip_origen,
        fecha_expiracion
      )
      VALUES (
        $1, $2, $3, $4, $5, $6, $7, $8, $9::date, $10, $11, $12::inet,
        NOW() + ($13 * INTERVAL '1 minute')
      )
      RETURNING id_desafio, fecha_expiracion;
    `,
    [
      idUsuario,
      idCiudadano,
      numeroDocumento,
      identificadorCd,
      nivelVerificacion,
      celularDestino,
      nombres,
      apellidos,
      fechaNacimiento,
      correoCd,
      otpHash,
      ipOrigen,
      minutosVigencia,
    ]
  );

  return resultado.rows[0];
}

export async function obtenerDesafioAutenticacion(idDesafio, client = pool) {
  const resultado = await client.query(
    `
      SELECT
        d.id_desafio,
        d.id_usuario,
        d.id_ciudadano,
        d.numero_documento,
        d.identificador_cd,
        d.nivel_verificacion,
        d.celular_destino,
        d.otp_hash,
        d.intentos_otp,
        d.consumido,
        d.fecha_expiracion,
        u.nombre_usuario,
        COALESCE(u.correo, d.correo_cd) AS correo,
        u.estado AS estado_usuario,
        COALESCE(c.nombres, d.nombres) AS nombres,
        COALESCE(c.apellidos, d.apellidos) AS apellidos,
        COALESCE(c.fecha_nacimiento, d.fecha_nacimiento) AS fecha_nacimiento
      FROM desafio_autenticacion d
      LEFT JOIN usuario u
        ON u.id_usuario = d.id_usuario
      LEFT JOIN ciudadano c
        ON c.id_ciudadano = d.id_ciudadano
      WHERE d.id_desafio = $1
      FOR UPDATE OF d;
    `,
    [idDesafio]
  );

  return resultado.rows[0] || null;
}

export async function registrarIntentoDesafioFallido(
  idDesafio,
  client = pool
) {
  const resultado = await client.query(
    `
      UPDATE desafio_autenticacion
      SET
        intentos_otp = intentos_otp + 1,
        consumido = CASE WHEN intentos_otp + 1 >= 3 THEN TRUE ELSE consumido END
      WHERE id_desafio = $1
      RETURNING intentos_otp, consumido;
    `,
    [idDesafio]
  );

  return resultado.rows[0] || null;
}

export async function marcarDesafioConsumido(idDesafio, client = pool) {
  await client.query(
    `
      UPDATE desafio_autenticacion
      SET consumido = TRUE
      WHERE id_desafio = $1;
    `,
    [idDesafio]
  );
}