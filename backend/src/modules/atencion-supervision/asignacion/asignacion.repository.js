import { crearError } from "../comun/atencion.utils.js";

const ESTADOS_NO_ASIGNABLES = ["FINALIZADA", "RECHAZADA", "CANCELADA"];

// Condicion comun de "funcionario habilitado" (RN-04, RN-05):
// funcionario activo, con usuario activo, rol de funcionario vigente
// y unidad activa dentro de la institucion indicada.
// Parametros: $1 = institucion, $2 = unidad (puede ser NULL).
const FUNCIONARIO_HABILITADO_SQL = `
  f.estado = 'ACTIVO'
  AND u.estado = 'ACTIVO'
  AND uo.estado = 'ACTIVA'
  AND fu.fecha_fin IS NULL
  AND uo.id_institucion = $1
  AND ($2::int IS NULL OR fu.id_unidad = $2::int)
  AND EXISTS (
    SELECT 1
    FROM usuario_rol ur
    INNER JOIN rol r ON r.id_rol = ur.id_rol
    WHERE ur.id_usuario = f.id_usuario
      AND ur.estado = 'ACTIVO'
      AND ur.fecha_fin IS NULL
      AND r.nombre = 'FUNCIONARIO_INSTITUCIONAL'
  )
`;

// Consulta sin bloqueo: sirve para decidir si la operacion es
// asignacion o reasignacion. Se vuelve a verificar bajo bloqueo.
function exigirClienteTransaccional(client) {
  if (!client || typeof client.query !== "function") {
    throw new TypeError(
      "La operacion requiere el cliente PostgreSQL de la transaccion."
    );
  }
}
export async function obtenerAsignacionActiva(
  idSolicitud,
  idInstitucion,
  client
) {
  exigirClienteTransaccional(client);

  const resultado = await client.query(
    `
      SELECT
        a.id_asignacion,
        a.id_funcionario
      FROM asignacion_solicitud a
      INNER JOIN solicitud s
        ON s.id_solicitud = a.id_solicitud
      INNER JOIN tramite t
        ON t.id_tramite = s.id_tramite
      WHERE a.id_solicitud = $1
        AND t.id_institucion = $2
        AND a.estado = 'ACTIVA';
    `,
    [idSolicitud, idInstitucion]
  );

  return resultado.rows[0] || null;
}
// Funcionarios que el supervisor puede elegir, con su carga actual.
export async function listarFuncionariosAsignables({
  idInstitucion,
  idUnidad,
  client,
}) {
  exigirClienteTransaccional(client);

  const resultado = await client.query(
    `
      SELECT
        f.id_funcionario,
        f.codigo_funcionario,
        f.cargo,
        u.nombre_usuario,
        uo.id_unidad,
        uo.nombre AS unidad,
        (
          SELECT COUNT(*)::int
          FROM asignacion_solicitud a
          WHERE a.id_funcionario = f.id_funcionario
            AND a.estado = 'ACTIVA'
        ) AS asignaciones_activas
      FROM funcionario f
      INNER JOIN usuario u
        ON u.id_usuario = f.id_usuario
      INNER JOIN funcionario_unidad fu
        ON fu.id_funcionario = f.id_funcionario
        AND fu.estado = 'ACTIVO'
      INNER JOIN unidad_organizativa uo
        ON uo.id_unidad = fu.id_unidad
      WHERE ${FUNCIONARIO_HABILITADO_SQL}
      ORDER BY uo.nombre, u.nombre_usuario;
    `,
    [idInstitucion, idUnidad]
  );

  return resultado.rows;
}

// Asignar o reasignar una solicitud en una sola transaccion.
// Cualquier validacion que falle revierte todo.
export async function asignarSolicitud({
  idSolicitud,
  idFuncionarioDestino,
  idUsuarioSupervisor,
  idInstitucion,
  idUnidad,
  esReasignacion,
  motivo,
}, client) {
  exigirClienteTransaccional(client);

  try {

    // 1. Bloquear la solicitud para serializar asignaciones concurrentes.
    //    Si no existe o es de otra institucion, se responde igual (404)
    //    para no revelar su existencia.
    const solicitud = (
      await client.query(
        `
          SELECT s.id_solicitud, s.estado_actual, s.codigo_solicitud
          FROM solicitud s
          INNER JOIN tramite t ON t.id_tramite = s.id_tramite
          WHERE s.id_solicitud = $1
            AND t.id_institucion = $2
          FOR UPDATE OF s;
        `,
        [idSolicitud, idInstitucion]
      )
    ).rows[0];

    if (!solicitud) {
      throw crearError("Solicitud no encontrada.", 404);
    }

    if (ESTADOS_NO_ASIGNABLES.includes(solicitud.estado_actual)) {
      throw crearError(
        "La solicitud ya no admite asignacion en su estado actual.",
        409
      );
    }

    // 2. Identificar al supervisor como funcionario activo.
    const supervisor = (
      await client.query(
        `
          SELECT id_funcionario
          FROM funcionario
          WHERE id_usuario = $1
            AND estado = 'ACTIVO';
        `,
        [idUsuarioSupervisor]
      )
    ).rows[0];

    if (!supervisor) {
      throw crearError(
        "Tu usuario no tiene un perfil de funcionario activo.",
        403
      );
    }

    // 3. Comprobar que el destino es un funcionario habilitado.
    const destino = (
      await client.query(
        `
          SELECT f.id_funcionario, fu.id_unidad
          FROM funcionario f
          INNER JOIN usuario u
            ON u.id_usuario = f.id_usuario
          INNER JOIN funcionario_unidad fu
            ON fu.id_funcionario = f.id_funcionario
            AND fu.estado = 'ACTIVO'
          INNER JOIN unidad_organizativa uo
            ON uo.id_unidad = fu.id_unidad
          WHERE f.id_funcionario = $3
            AND ${FUNCIONARIO_HABILITADO_SQL};
        `,
        [idInstitucion, idUnidad, idFuncionarioDestino]
      )
    ).rows[0];

    if (!destino) {
      throw crearError(
        "El funcionario indicado no esta habilitado para recibir la solicitud.",
        422
      );
    }

    // 4. Verificar la asignacion vigente bajo bloqueo.
    const activa = (
      await client.query(
        `
          SELECT id_asignacion, id_funcionario
          FROM asignacion_solicitud
          WHERE id_solicitud = $1
            AND estado = 'ACTIVA'
          FOR UPDATE;
        `,
        [idSolicitud]
      )
    ).rows[0];

    if (Boolean(activa) !== esReasignacion) {
      throw crearError(
        "La asignacion de la solicitud cambio mientras se procesaba. Intenta de nuevo.",
        409
      );
    }

    if (activa && activa.id_funcionario === idFuncionarioDestino) {
      throw crearError(
        "La solicitud ya esta asignada a ese funcionario.",
        409
      );
    }

    // 5. Cerrar la asignacion anterior (si existe).
    if (activa) {
      await client.query(
        `
          UPDATE asignacion_solicitud
          SET estado = 'REASIGNADA',
              fecha_fin = CURRENT_TIMESTAMP
          WHERE id_asignacion = $1;
        `,
        [activa.id_asignacion]
      );
    }

    // 6. Crear la nueva asignacion.
    const nueva = (
      await client.query(
        `
          INSERT INTO asignacion_solicitud
            (id_solicitud, id_funcionario, id_supervisor, id_unidad)
          VALUES ($1, $2, $3, $4)
          RETURNING id_asignacion, id_unidad, fecha_asignacion;
        `,
        [idSolicitud, idFuncionarioDestino, supervisor.id_funcionario, destino.id_unidad]
      )
    ).rows[0];

    // 7. Ciclo de vida (informe v1.3): al asignar un funcionario, una
    //    solicitud REGISTRADA pasa a EN_REVISION (responsable: supervisor).
    //    Cada cambio de estado queda en historial_estado (RN-10).
    let estadoNuevo = solicitud.estado_actual;

    if (solicitud.estado_actual === "REGISTRADA") {
      estadoNuevo = "EN_REVISION";

      await client.query(
        `
          UPDATE solicitud
          SET estado_actual = 'EN_REVISION'
          WHERE id_solicitud = $1;
        `,
        [idSolicitud]
      );

      await client.query(
        `
          INSERT INTO historial_estado
            (id_solicitud, id_usuario, estado_anterior,
             estado_nuevo, observacion)
          VALUES ($1, $2, 'REGISTRADA', 'EN_REVISION', $3);
        `,
        [
          idSolicitud,
          idUsuarioSupervisor,
          "Asignacion de la solicitud a un funcionario.",
        ]
      );
    }

    // 8. Registrar en auditoria (RN-15: solo se inserta).
    await client.query(
      `
        INSERT INTO auditoria
          (id_usuario, operacion, entidad_afectada,
           id_elemento_afectado, detalle)
        VALUES ($1, $2, 'asignacion_solicitud', $3, $4);
      `,
      [
        idUsuarioSupervisor,
        activa ? "REASIGNAR_SOLICITUD" : "ASIGNAR_SOLICITUD",
        nueva.id_asignacion,
        JSON.stringify({
          id_solicitud: idSolicitud,
          codigo_solicitud: solicitud.codigo_solicitud,
          id_funcionario_anterior: activa ? activa.id_funcionario : null,
          id_funcionario_nuevo: idFuncionarioDestino,
          estado_anterior: solicitud.estado_actual,
          estado_nuevo: estadoNuevo,
          motivo: motivo || null,
        }),
      ]
    );


    return {
      id_asignacion: nueva.id_asignacion,
      id_solicitud: idSolicitud,
      codigo_solicitud: solicitud.codigo_solicitud,
      id_funcionario: idFuncionarioDestino,
      id_unidad: nueva.id_unidad,
      fecha_asignacion: nueva.fecha_asignacion,
      reasignada: Boolean(activa),
      id_funcionario_anterior: activa ? activa.id_funcionario : null,
      estado_solicitud: estadoNuevo,
    };
  } catch (error) {
    // La restriccion unica de asignacion activa protege contra carreras.
    if (error.code === "23505") {
      throw crearError(
        "La solicitud ya tiene una asignacion activa. Intenta de nuevo.",
        409
      );
    }

    throw error;
  }
}