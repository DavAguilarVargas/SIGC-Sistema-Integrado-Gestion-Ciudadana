import { pool } from "../../config/database.js";

// ============================================================
// 1. USUARIOS
// ============================================================

// Buscar una cuenta por correo o nombre de usuario.
// La columna se selecciona mediante una condicion interna,
// nunca mediante una entrada SQL proporcionada por el cliente.
export async function buscarUsuarioPorIdentificador(identificador) {
  const esCorreo = identificador.includes("@");
  const columna = esCorreo ? "correo" : "nombre_usuario";

  const resultado = await pool.query(
    `
      SELECT
        u.id_usuario,
        u.nombre_usuario,
        u.correo,
        u.clave_hash,
        u.estado,
        u.fecha_registro,

        EXISTS (
          SELECT 1
          FROM ciudadano c
          WHERE c.id_usuario = u.id_usuario
        ) AS tiene_perfil_ciudadano,

        EXISTS (
          SELECT 1
          FROM funcionario f
          WHERE f.id_usuario = u.id_usuario
            AND f.estado = 'ACTIVO'
        ) AS tiene_perfil_funcionario

      FROM usuario u
      WHERE LOWER(u.${columna}) = LOWER($1)
      LIMIT 1;
    `,
    [identificador]
  );

  return resultado.rows[0] || null;
}


// ============================================================
// 2. CONTEXTOS Y PERMISOS
// ============================================================

// Obtener las asignaciones de roles vigentes de una cuenta.
// No se aceptan roles enviados por el frontend.
export async function obtenerContextosDisponibles(idUsuario, client) {
  const resultado = await client.query(
    `
      SELECT
        ur.id_usuario_rol,
        r.id_rol,
        r.nombre AS rol,
        r.descripcion AS descripcion_rol,

        ur.alcance,

        ur.id_institucion,
        i.nombre AS institucion,
        i.sigla AS sigla_institucion,

        ur.id_unidad,
        un.nombre AS unidad,

        EXISTS (
          SELECT 1
          FROM ciudadano c
          WHERE c.id_usuario = ur.id_usuario
        ) AS tiene_perfil_ciudadano,

        EXISTS (
          SELECT 1
          FROM funcionario f
          WHERE f.id_usuario = ur.id_usuario
            AND f.estado = 'ACTIVO'
        ) AS tiene_perfil_funcionario

      FROM usuario_rol ur

      INNER JOIN usuario u
        ON u.id_usuario = ur.id_usuario

      INNER JOIN rol r
        ON r.id_rol = ur.id_rol

      LEFT JOIN institucion i
        ON i.id_institucion = ur.id_institucion

      LEFT JOIN unidad_organizativa un
        ON un.id_unidad = ur.id_unidad
        AND un.id_institucion = ur.id_institucion

      WHERE ur.id_usuario = $1
        AND u.estado = 'ACTIVO'
        AND ur.estado = 'ACTIVO'
        AND ur.fecha_fin IS NULL
        -- El rol ciudadano requiere un perfil ciudadano registrado.
        AND (
          NOT EXISTS (
            SELECT 1
            FROM rol r_contexto
            WHERE r_contexto.id_rol = ur.id_rol
              AND r_contexto.nombre = 'CIUDADANO'
          )
          OR EXISTS (
            SELECT 1
            FROM ciudadano c_contexto
            WHERE c_contexto.id_usuario = ur.id_usuario
          )
        )

        -- Los roles institucionales requieren una asignacion
        -- vigente de funcionario dentro del alcance autorizado.
        AND (
          NOT EXISTS (
            SELECT 1
            FROM rol r_contexto
            WHERE r_contexto.id_rol = ur.id_rol
              AND r_contexto.nombre IN (
                'FUNCIONARIO_INSTITUCIONAL',
                'SUPERVISOR_INSTITUCIONAL'
              )
          )
          OR (
            ur.alcance IN ('INSTITUCION', 'UNIDAD')
            AND EXISTS (
              SELECT 1
              FROM funcionario f_contexto
              INNER JOIN funcionario_unidad fu_contexto
                ON fu_contexto.id_funcionario = f_contexto.id_funcionario
                AND fu_contexto.estado = 'ACTIVO'
                AND fu_contexto.fecha_fin IS NULL
              INNER JOIN unidad_organizativa unidad_contexto
                ON unidad_contexto.id_unidad = fu_contexto.id_unidad
                AND unidad_contexto.estado = 'ACTIVA'
              WHERE f_contexto.id_usuario = ur.id_usuario
                AND f_contexto.estado = 'ACTIVO'
                AND (
                  ur.id_institucion IS NULL
                  OR unidad_contexto.id_institucion = ur.id_institucion
                )
                AND (
                  ur.id_unidad IS NULL
                  OR fu_contexto.id_unidad = ur.id_unidad
                )
            )
          )
        )

        AND (
          ur.id_institucion IS NULL
          OR i.estado = 'ACTIVA'
        )

        AND (
          ur.id_unidad IS NULL
          OR un.estado = 'ACTIVA'
        )

      ORDER BY
        r.nombre,
        i.nombre NULLS FIRST,
        un.nombre NULLS FIRST;
    `,
    [idUsuario]
  );

  return resultado.rows;
}


// Obtener los permisos de una asignacion concreta.
// Se comprueba que la asignacion pertenezca al usuario
// y que sus condiciones de vigencia sigan cumpliendose.
export async function obtenerPermisosContexto(
  idUsuario,
  idUsuarioRol,
  client
) {
  const resultado = await client.query(
    `
      SELECT
        p.id_permiso,
        p.nombre,
        p.descripcion

      FROM usuario_rol ur

      INNER JOIN usuario u
        ON u.id_usuario = ur.id_usuario

      INNER JOIN rol_permiso rp
        ON rp.id_rol = ur.id_rol

      INNER JOIN permiso p
        ON p.id_permiso = rp.id_permiso

      LEFT JOIN institucion i
        ON i.id_institucion = ur.id_institucion

      LEFT JOIN unidad_organizativa un
        ON un.id_unidad = ur.id_unidad
        AND un.id_institucion = ur.id_institucion

      WHERE ur.id_usuario = $1
        AND ur.id_usuario_rol = $2
        AND u.estado = 'ACTIVO'
        AND ur.estado = 'ACTIVO'
        AND ur.fecha_fin IS NULL
        -- El rol ciudadano requiere un perfil ciudadano registrado.
        AND (
          NOT EXISTS (
            SELECT 1
            FROM rol r_contexto
            WHERE r_contexto.id_rol = ur.id_rol
              AND r_contexto.nombre = 'CIUDADANO'
          )
          OR EXISTS (
            SELECT 1
            FROM ciudadano c_contexto
            WHERE c_contexto.id_usuario = ur.id_usuario
          )
        )

        -- Los roles institucionales requieren una asignacion
        -- vigente de funcionario dentro del alcance autorizado.
        AND (
          NOT EXISTS (
            SELECT 1
            FROM rol r_contexto
            WHERE r_contexto.id_rol = ur.id_rol
              AND r_contexto.nombre IN (
                'FUNCIONARIO_INSTITUCIONAL',
                'SUPERVISOR_INSTITUCIONAL'
              )
          )
          OR (
            ur.alcance IN ('INSTITUCION', 'UNIDAD')
            AND EXISTS (
              SELECT 1
              FROM funcionario f_contexto
              INNER JOIN funcionario_unidad fu_contexto
                ON fu_contexto.id_funcionario = f_contexto.id_funcionario
                AND fu_contexto.estado = 'ACTIVO'
                AND fu_contexto.fecha_fin IS NULL
              INNER JOIN unidad_organizativa unidad_contexto
                ON unidad_contexto.id_unidad = fu_contexto.id_unidad
                AND unidad_contexto.estado = 'ACTIVA'
              WHERE f_contexto.id_usuario = ur.id_usuario
                AND f_contexto.estado = 'ACTIVO'
                AND (
                  ur.id_institucion IS NULL
                  OR unidad_contexto.id_institucion = ur.id_institucion
                )
                AND (
                  ur.id_unidad IS NULL
                  OR fu_contexto.id_unidad = ur.id_unidad
                )
            )
          )
        )

        AND (
          ur.id_institucion IS NULL
          OR i.estado = 'ACTIVA'
        )

        AND (
          ur.id_unidad IS NULL
          OR un.estado = 'ACTIVA'
        )

      ORDER BY p.nombre;
    `,
    [idUsuario, idUsuarioRol]
  );

  return resultado.rows;
}


// ============================================================
// 3. CREACION Y CONSULTA DE SESIONES
// ============================================================

// Crear una sesion sin contexto activo.
// El usuario seleccionara un contexto posteriormente.
export async function crearSesion({
  idUsuario,
  tokenHash,
  fechaExpiracion,
}, client) {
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
        ultima_actividad;
    `,
    [idUsuario, tokenHash, fechaExpiracion]
  );

  return resultado.rows[0];
}


// Buscar una sesion por su hash y verificar:
// - que no este revocada;
// - que no haya expirado;
// - que no supere el tiempo maximo de inactividad;
// - que la cuenta permanezca activa.
export async function buscarSesionValida(
  tokenHash,
  inactividadMaximaSegundos,
  client
) {
  const resultado = await client.query(
    `
      SELECT
        s.id_sesion,
        s.id_usuario,

        CASE
          WHEN s.id_usuario_rol_activo IS NULL THEN NULL
          WHEN ur.id_usuario_rol IS NOT NULL
            THEN s.id_usuario_rol_activo
          ELSE NULL
        END AS id_usuario_rol_activo,

        s.fecha_creacion,
        s.fecha_expiracion,
        s.ultima_actividad,

        u.nombre_usuario,
        u.correo,

        CASE
          WHEN ur.id_usuario_rol IS NULL THEN NULL
          ELSE jsonb_build_object(
            'id_usuario_rol', ur.id_usuario_rol,
            'id_rol', r.id_rol,
            'rol', r.nombre,
            'descripcion', r.descripcion,
            'alcance', ur.alcance,
            'id_institucion', ur.id_institucion,
            'institucion', i.nombre,
            'id_unidad', ur.id_unidad,
            'unidad', un.nombre
          )
        END AS contexto_activo

      FROM sesion_usuario s

      INNER JOIN usuario u
        ON u.id_usuario = s.id_usuario

      LEFT JOIN usuario_rol ur
        ON ur.id_usuario_rol = s.id_usuario_rol_activo
        AND ur.id_usuario = s.id_usuario
        AND ur.estado = 'ACTIVO'
        AND ur.fecha_fin IS NULL
        -- El rol ciudadano requiere un perfil ciudadano registrado.
        AND (
          NOT EXISTS (
            SELECT 1
            FROM rol r_contexto
            WHERE r_contexto.id_rol = ur.id_rol
              AND r_contexto.nombre = 'CIUDADANO'
          )
          OR EXISTS (
            SELECT 1
            FROM ciudadano c_contexto
            WHERE c_contexto.id_usuario = ur.id_usuario
          )
        )

        -- Los roles institucionales requieren una asignacion
        -- vigente de funcionario dentro del alcance autorizado.
        AND (
          NOT EXISTS (
            SELECT 1
            FROM rol r_contexto
            WHERE r_contexto.id_rol = ur.id_rol
              AND r_contexto.nombre IN (
                'FUNCIONARIO_INSTITUCIONAL',
                'SUPERVISOR_INSTITUCIONAL'
              )
          )
          OR (
            ur.alcance IN ('INSTITUCION', 'UNIDAD')
            AND EXISTS (
              SELECT 1
              FROM funcionario f_contexto
              INNER JOIN funcionario_unidad fu_contexto
                ON fu_contexto.id_funcionario = f_contexto.id_funcionario
                AND fu_contexto.estado = 'ACTIVO'
                AND fu_contexto.fecha_fin IS NULL
              INNER JOIN unidad_organizativa unidad_contexto
                ON unidad_contexto.id_unidad = fu_contexto.id_unidad
                AND unidad_contexto.estado = 'ACTIVA'
              WHERE f_contexto.id_usuario = ur.id_usuario
                AND f_contexto.estado = 'ACTIVO'
                AND (
                  ur.id_institucion IS NULL
                  OR unidad_contexto.id_institucion = ur.id_institucion
                )
                AND (
                  ur.id_unidad IS NULL
                  OR fu_contexto.id_unidad = ur.id_unidad
                )
            )
          )
        )

        AND (
          ur.id_institucion IS NULL
          OR EXISTS (
            SELECT 1
            FROM institucion ix
            WHERE ix.id_institucion = ur.id_institucion
              AND ix.estado = 'ACTIVA'
          )
        )

        AND (
          ur.id_unidad IS NULL
          OR EXISTS (
            SELECT 1
            FROM unidad_organizativa ux
            WHERE ux.id_unidad = ur.id_unidad
              AND ux.id_institucion = ur.id_institucion
              AND ux.estado = 'ACTIVA'
          )
        )

      LEFT JOIN rol r
        ON r.id_rol = ur.id_rol

      LEFT JOIN institucion i
        ON i.id_institucion = ur.id_institucion

      LEFT JOIN unidad_organizativa un
        ON un.id_unidad = ur.id_unidad
        AND un.id_institucion = ur.id_institucion

      WHERE s.token_hash = $1
        AND s.fecha_revocacion IS NULL
        AND s.fecha_expiracion > CURRENT_TIMESTAMP
        AND s.ultima_actividad >= (
          CURRENT_TIMESTAMP -
          make_interval(secs => $2::double precision)
        )
        AND u.estado = 'ACTIVO';

    `,
    [tokenHash, inactividadMaximaSegundos]
  );

  return resultado.rows[0] || null;
}


// ============================================================
// 4. ACTIVIDAD Y SELECCION DE CONTEXTO
// ============================================================

// Actualizar la ultima actividad de una sesion vigente.
export async function actualizarActividad(
  idSesion,
  idUsuario,
  inactividadMaximaSegundos,
  client
) {
  const resultado = await client.query(
    `
      UPDATE sesion_usuario AS s
      SET ultima_actividad = CURRENT_TIMESTAMP
      WHERE s.id_sesion = $1
        AND s.id_usuario = $2
        AND s.fecha_revocacion IS NULL
        AND s.fecha_expiracion > CURRENT_TIMESTAMP

        -- Evitar reactivar sesiones que ya superaron la inactividad.
        AND s.ultima_actividad >= (
          CURRENT_TIMESTAMP -
          make_interval(secs => $3::double precision)
        )

        -- La cuenta debe continuar activa.
        AND EXISTS (
          SELECT 1
          FROM usuario u
          WHERE u.id_usuario = s.id_usuario
            AND u.estado = 'ACTIVO'
        )

      RETURNING
        s.id_sesion,
        s.ultima_actividad;
    `,
    [idSesion, idUsuario, inactividadMaximaSegundos]
  );

  return resultado.rows[0] || null;
}


// Seleccionar un contexto solamente si:
// - pertenece al usuario de la sesion;
// - la asignacion esta activa;
// - la cuenta esta activa;
// - la institucion y unidad siguen habilitadas.
export async function seleccionarContexto(
  idSesion,
  idUsuario,
  idUsuarioRol,
  client
) {
  const resultado = await client.query(
    `
      UPDATE sesion_usuario s

      SET
        id_usuario_rol_activo = ur.id_usuario_rol,
        ultima_actividad = CURRENT_TIMESTAMP

      FROM usuario_rol ur

      INNER JOIN usuario u
        ON u.id_usuario = ur.id_usuario

      LEFT JOIN institucion i
        ON i.id_institucion = ur.id_institucion

      LEFT JOIN unidad_organizativa un
        ON un.id_unidad = ur.id_unidad
        AND un.id_institucion = ur.id_institucion

      WHERE s.id_sesion = $1
        AND s.id_usuario = $2
        AND s.fecha_revocacion IS NULL
        AND s.fecha_expiracion > CURRENT_TIMESTAMP

        AND ur.id_usuario_rol = $3
        AND ur.id_usuario = $2
        AND ur.estado = 'ACTIVO'
        AND ur.fecha_fin IS NULL
        -- El rol ciudadano requiere un perfil ciudadano registrado.
        AND (
          NOT EXISTS (
            SELECT 1
            FROM rol r_contexto
            WHERE r_contexto.id_rol = ur.id_rol
              AND r_contexto.nombre = 'CIUDADANO'
          )
          OR EXISTS (
            SELECT 1
            FROM ciudadano c_contexto
            WHERE c_contexto.id_usuario = ur.id_usuario
          )
        )

        -- Los roles institucionales requieren una asignacion
        -- vigente de funcionario dentro del alcance autorizado.
        AND (
          NOT EXISTS (
            SELECT 1
            FROM rol r_contexto
            WHERE r_contexto.id_rol = ur.id_rol
              AND r_contexto.nombre IN (
                'FUNCIONARIO_INSTITUCIONAL',
                'SUPERVISOR_INSTITUCIONAL'
              )
          )
          OR (
            ur.alcance IN ('INSTITUCION', 'UNIDAD')
            AND EXISTS (
              SELECT 1
              FROM funcionario f_contexto
              INNER JOIN funcionario_unidad fu_contexto
                ON fu_contexto.id_funcionario = f_contexto.id_funcionario
                AND fu_contexto.estado = 'ACTIVO'
                AND fu_contexto.fecha_fin IS NULL
              INNER JOIN unidad_organizativa unidad_contexto
                ON unidad_contexto.id_unidad = fu_contexto.id_unidad
                AND unidad_contexto.estado = 'ACTIVA'
              WHERE f_contexto.id_usuario = ur.id_usuario
                AND f_contexto.estado = 'ACTIVO'
                AND (
                  ur.id_institucion IS NULL
                  OR unidad_contexto.id_institucion = ur.id_institucion
                )
                AND (
                  ur.id_unidad IS NULL
                  OR fu_contexto.id_unidad = ur.id_unidad
                )
            )
          )
        )

        AND u.estado = 'ACTIVO'

        AND (
          ur.id_institucion IS NULL
          OR i.estado = 'ACTIVA'
        )

        AND (
          ur.id_unidad IS NULL
          OR un.estado = 'ACTIVA'
        )

      RETURNING
        s.id_sesion,
        s.id_usuario,
        s.id_usuario_rol_activo,
        s.ultima_actividad;
    `,
    [idSesion, idUsuario, idUsuarioRol]
  );

  return resultado.rows[0] || null;
}


// ============================================================
// 5. REVOCACION DE SESIONES
// ============================================================

// Revocar una sesion especifica perteneciente a un usuario.
export async function revocarSesion(idSesion, idUsuario, client) {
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


// Revocar todas las sesiones vigentes de un usuario.
// Util para una futura opcion de cerrar todas las sesiones.
export async function revocarSesionesUsuario(idUsuario, client) {
  const resultado = await client.query(
    `
      UPDATE sesion_usuario
      SET fecha_revocacion = CURRENT_TIMESTAMP
      WHERE id_usuario = $1
        AND fecha_revocacion IS NULL
      RETURNING id_sesion;
    `,
    [idUsuario]
  );

  return resultado.rowCount;
}
