import dotenv from "dotenv";
import bcrypt from "bcryptjs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const directorio = dirname(fileURLToPath(import.meta.url));

dotenv.config({
  path: resolve(directorio, "../.env"),
});

if (
  process.env.NODE_ENV === "production" ||
  process.env.SIGC_ALLOW_DEMO_SEED !== "true"
) {
  throw new Error("Script permitido únicamente en desarrollo.");
}

const passwordCiudadano = process.env.SIGC_DEMO_CIUDADANO_PASSWORD;

if (!passwordCiudadano || passwordCiudadano.length < 10) {
  throw new Error("No se proporcionó una contraseña DEMO válida.");
}

const { pool } = await import("../src/config/database.js");

let cliente;
let transaccionIniciada = false;

const datosSolicitudes = [
  {
    codigo: "SIGC-DEMO-SOL-001",
    estado: "EN_REVISION",
    diasLimite: 10,
    historial: [
      {
        anterior: null,
        nuevo: "REGISTRADA",
        actor: "CIUDADANO",
        observacion: "Registro inicial de solicitud de demostración.",
      },
      {
        anterior: "REGISTRADA",
        nuevo: "EN_REVISION",
        actor: "FUNCIONARIO",
        observacion: "Inicio de revisión documental de demostración.",
      },
    ],
  },
  {
    codigo: "SIGC-DEMO-SOL-002",
    estado: "OBSERVADA",
    diasLimite: 5,
    historial: [
      {
        anterior: null,
        nuevo: "REGISTRADA",
        actor: "CIUDADANO",
        observacion: "Registro inicial de solicitud de demostración.",
      },
      {
        anterior: "REGISTRADA",
        nuevo: "EN_REVISION",
        actor: "FUNCIONARIO",
        observacion: "Revisión inicial de la documentación.",
      },
      {
        anterior: "EN_REVISION",
        nuevo: "OBSERVADA",
        actor: "FUNCIONARIO",
        observacion: "Se requiere completar información de demostración.",
      },
    ],
  },
  {
    codigo: "SIGC-DEMO-SOL-003",
    estado: "REGISTRADA",
    diasLimite: 15,
    historial: [
      {
        anterior: null,
        nuevo: "REGISTRADA",
        actor: "CIUDADANO",
        observacion: "Registro inicial de solicitud de demostración.",
      },
    ],
  },
];

try {
  cliente = await pool.connect();

  const hashCiudadano = await bcrypt.hash(passwordCiudadano, 12);

  await cliente.query("BEGIN");
  transaccionIniciada = true;

  console.log("\n========== VERIFICAR INSTITUCION Y TRAMITE ==========");

  const resultadoTramite = await cliente.query(`
    SELECT
      t.id_tramite,
      t.id_institucion,
      t.nombre,
      i.sigla
    FROM tramite t
    INNER JOIN institucion i
      ON i.id_institucion = t.id_institucion
    WHERE i.sigla = 'GAMLP-DEMO'
      AND t.estado = 'ACTIVO'
      AND t.nombre ILIKE '%Licencia de Funcionamiento%'
  `);

  if (resultadoTramite.rows.length !== 1) {
    throw new Error(
      "Se esperaba exactamente un trámite activo de Licencia de Funcionamiento en GAMLP-DEMO."
    );
  }

  const tramite = resultadoTramite.rows[0];

  console.log(tramite);

  console.log("\n========== VERIFICAR FUNCIONARIOS ==========");

  const resultadoPersonal = await cliente.query(`
    SELECT
      u.id_usuario,
      u.nombre_usuario,
      f.id_funcionario,
      r.nombre AS rol,
      ur.alcance,
      ur.id_institucion,
      ur.id_unidad
    FROM usuario u
    INNER JOIN funcionario f
      ON f.id_usuario = u.id_usuario
    INNER JOIN usuario_rol ur
      ON ur.id_usuario = u.id_usuario
      AND ur.estado = 'ACTIVO'
      AND ur.fecha_fin IS NULL
    INNER JOIN rol r
      ON r.id_rol = ur.id_rol
    WHERE u.nombre_usuario IN (
      'lucia.fernandez',
      'marco.vargas'
    )
      AND u.estado = 'ACTIVO'
      AND f.estado = 'ACTIVO'
  `);

  const personal = new Map(
    resultadoPersonal.rows.map((persona) => [
      persona.nombre_usuario,
      persona,
    ])
  );

  const lucia = personal.get("lucia.fernandez");
  const marco = personal.get("marco.vargas");

  if (!lucia || !marco) {
    throw new Error("No se encontraron los dos funcionarios DEMO.");
  }

  if (
    lucia.rol !== "FUNCIONARIO_INSTITUCIONAL" ||
    lucia.alcance !== "UNIDAD" ||
    Number(lucia.id_institucion) !== Number(tramite.id_institucion) ||
    Number(lucia.id_unidad) !== 2
  ) {
    throw new Error("El contexto institucional de Lucía no es válido.");
  }

  if (
    marco.rol !== "SUPERVISOR_INSTITUCIONAL" ||
    marco.alcance !== "INSTITUCION" ||
    Number(marco.id_institucion) !== Number(tramite.id_institucion)
  ) {
    throw new Error("El contexto institucional de Marco no es válido.");
  }

  const asignacionesUnidad = await cliente.query(`
    SELECT id_funcionario
    FROM funcionario_unidad
    WHERE id_funcionario = ANY($1::integer[])
      AND id_unidad = 2
      AND estado = 'ACTIVO'
      AND fecha_fin IS NULL
  `, [[lucia.id_funcionario, marco.id_funcionario]]);

  if (asignacionesUnidad.rows.length !== 2) {
    throw new Error("Los dos funcionarios deben tener una asignación organizativa activa en la unidad 2.");
  }

  console.log("OK: Lucía y Marco verificados.");

  console.log("\n========== CREAR O RECUPERAR CIUDADANO ==========");

  const resultadoUsuario = await cliente.query(`
    SELECT id_usuario, nombre_usuario, correo, estado
    FROM usuario
    WHERE LOWER(nombre_usuario) = 'andrea.rojas'
       OR LOWER(correo) = 'andrea.rojas@sigc.test'
    FOR UPDATE
  `);

  let idUsuarioCiudadano;

  if (resultadoUsuario.rows.length > 1) {
    throw new Error("Existen identificadores duplicados para el ciudadano DEMO.");
  }

  if (resultadoUsuario.rows.length === 1) {
    const existente = resultadoUsuario.rows[0];

    if (
      existente.nombre_usuario !== "andrea.rojas" ||
      existente.correo !== "andrea.rojas@sigc.test" ||
      existente.estado !== "ACTIVO"
    ) {
      throw new Error("La cuenta existente no coincide con el ciudadano DEMO esperado.");
    }

    idUsuarioCiudadano = existente.id_usuario;
    console.log("OK: cuenta ciudadana existente.");
  } else {
    const nuevoUsuario = await cliente.query(`
      INSERT INTO usuario (
        nombre_usuario,
        correo,
        clave_hash,
        estado
      )
      VALUES (
        'andrea.rojas',
        'andrea.rojas@sigc.test',
        $1,
        'ACTIVO'
      )
      RETURNING id_usuario
    `, [hashCiudadano]);

    idUsuarioCiudadano = nuevoUsuario.rows[0].id_usuario;
    console.log("OK: usuario ciudadano creado.");
  }

  const resultadoCiudadano = await cliente.query(`
    SELECT id_ciudadano, id_usuario, numero_documento
    FROM ciudadano
    WHERE id_usuario = $1
       OR numero_documento = 'DEMO-CI-001'
    FOR UPDATE
  `, [idUsuarioCiudadano]);

  let idCiudadano;

  if (resultadoCiudadano.rows.length > 1) {
    throw new Error("Se encontraron perfiles ciudadanos duplicados.");
  }

  if (resultadoCiudadano.rows.length === 1) {
    const existente = resultadoCiudadano.rows[0];

    if (
      Number(existente.id_usuario) !== Number(idUsuarioCiudadano) ||
      existente.numero_documento !== "DEMO-CI-001"
    ) {
      throw new Error("El perfil ciudadano existente no coincide con Andrea Rojas.");
    }

    idCiudadano = existente.id_ciudadano;
    console.log("OK: perfil ciudadano existente.");
  } else {
    const nuevoCiudadano = await cliente.query(`
      INSERT INTO ciudadano (
        id_usuario,
        numero_documento,
        nombres,
        apellidos
      )
      VALUES ($1, 'DEMO-CI-001', 'Andrea', 'Rojas')
      RETURNING id_ciudadano
    `, [idUsuarioCiudadano]);

    idCiudadano = nuevoCiudadano.rows[0].id_ciudadano;
    console.log("OK: perfil de Andrea Rojas creado.");
  }

  console.log("\n========== ASIGNAR ROL CIUDADANO ==========");

  const resultadoRol = await cliente.query(`
    SELECT id_rol
    FROM rol
    WHERE nombre = 'CIUDADANO'
  `);

  if (resultadoRol.rows.length !== 1) {
    throw new Error("No existe el rol CIUDADANO.");
  }

  const idRolCiudadano = resultadoRol.rows[0].id_rol;

  const asignacionCiudadana = await cliente.query(`
    SELECT id_usuario_rol, alcance, id_institucion, id_unidad
    FROM usuario_rol
    WHERE id_usuario = $1
      AND id_rol = $2
      AND estado = 'ACTIVO'
      AND fecha_fin IS NULL
    FOR UPDATE
  `, [idUsuarioCiudadano, idRolCiudadano]);

  if (asignacionCiudadana.rows.length === 0) {
    await cliente.query(`
      INSERT INTO usuario_rol (
        id_usuario,
        id_rol,
        estado,
        alcance,
        id_institucion,
        id_unidad
      )
      VALUES ($1, $2, 'ACTIVO', 'GLOBAL', NULL, NULL)
    `, [idUsuarioCiudadano, idRolCiudadano]);
  } else {
    const contexto = asignacionCiudadana.rows[0];

    if (
      contexto.alcance !== "GLOBAL" ||
      contexto.id_institucion !== null ||
      contexto.id_unidad !== null
    ) {
      throw new Error("La asignación ciudadana existente tiene un alcance inesperado.");
    }
  }

  console.log("OK: rol ciudadano activo.");

  console.log("\n========== CREAR SOLICITUDES DEMO ==========");

  const idActores = {
    CIUDADANO: idUsuarioCiudadano,
    FUNCIONARIO: lucia.id_usuario,
  };

  const resumen = [];

  for (const datos of datosSolicitudes) {
    const existente = await cliente.query(`
      SELECT
        id_solicitud,
        id_ciudadano,
        id_tramite,
        estado_actual
      FROM solicitud
      WHERE codigo_solicitud = $1
      FOR UPDATE
    `, [datos.codigo]);

    let idSolicitud;

    if (existente.rows.length === 1) {
      const solicitud = existente.rows[0];

      if (
        Number(solicitud.id_ciudadano) !== Number(idCiudadano) ||
        Number(solicitud.id_tramite) !== Number(tramite.id_tramite) ||
        solicitud.estado_actual !== datos.estado
      ) {
        throw new Error(`La solicitud ${datos.codigo} existe con datos diferentes.`);
      }

      idSolicitud = solicitud.id_solicitud;
      console.log(`Existente: ${datos.codigo}`);
    } else {
      const nueva = await cliente.query(`
        INSERT INTO solicitud (
          id_ciudadano,
          id_tramite,
          codigo_solicitud,
          fecha_limite,
          estado_actual
        )
        VALUES (
          $1,
          $2,
          $3,
          CURRENT_DATE + $4::integer,
          $5
        )
        RETURNING id_solicitud
      `, [
        idCiudadano,
        tramite.id_tramite,
        datos.codigo,
        datos.diasLimite,
        datos.estado,
      ]);

      idSolicitud = nueva.rows[0].id_solicitud;
      console.log(`Creada: ${datos.codigo}`);
    }

    // Añadir los eventos de historial solo si aún no existen.
    for (const evento of datos.historial) {
      const idActor = idActores[evento.actor];

      const existeEvento = await cliente.query(`
        SELECT id_historial
        FROM historial_estado
        WHERE id_solicitud = $1
          AND id_usuario = $2
          AND estado_nuevo = $3
          AND observacion IS NOT DISTINCT FROM $4::text
        LIMIT 1
      `, [
        idSolicitud,
        idActor,
        evento.nuevo,
        evento.observacion,
      ]);

      if (existeEvento.rows.length === 0) {
        await cliente.query(`
          INSERT INTO historial_estado (
            id_solicitud,
            id_usuario,
            estado_anterior,
            estado_nuevo,
            observacion
          )
          VALUES ($1, $2, $3, $4, $5)
        `, [
          idSolicitud,
          idActor,
          evento.anterior,
          evento.nuevo,
          evento.observacion,
        ]);
      }
    }

    // Cada solicitud estará asignada a Lucía y supervisada por Marco.
    const asignacionActiva = await cliente.query(`
      SELECT id_asignacion, id_funcionario, id_supervisor
      FROM asignacion_solicitud
      WHERE id_solicitud = $1
        AND estado = 'ACTIVA'
      FOR UPDATE
    `, [idSolicitud]);

    if (asignacionActiva.rows.length > 1) {
      throw new Error(`Hay varias asignaciones activas en ${datos.codigo}.`);
    }

    if (asignacionActiva.rows.length === 1) {
      const asignacion = asignacionActiva.rows[0];

      if (
        Number(asignacion.id_funcionario) !== Number(lucia.id_funcionario) ||
        Number(asignacion.id_supervisor) !== Number(marco.id_funcionario)
      ) {
        throw new Error(`La asignación de ${datos.codigo} no coincide con los responsables DEMO.`);
      }
    } else {
      await cliente.query(`
        INSERT INTO asignacion_solicitud (
          id_solicitud,
          id_funcionario,
          id_supervisor,
          estado
        )
        VALUES ($1, $2, $3, 'ACTIVA')
      `, [
        idSolicitud,
        lucia.id_funcionario,
        marco.id_funcionario,
      ]);
    }

    resumen.push({
      codigo: datos.codigo,
      idSolicitud,
      estado: datos.estado,
    });
  }

  console.log("\n========== VERIFICACION FINAL ==========");

  const verificacion = await cliente.query(`
    SELECT
      s.codigo_solicitud,
      s.estado_actual,
      t.nombre AS tramite,
      c.nombres || ' ' || c.apellidos AS ciudadano,
      uf.nombre_usuario AS funcionario,
      us.nombre_usuario AS supervisor,
      COUNT(DISTINCT h.id_historial)::int AS eventos_historial
    FROM solicitud s
    INNER JOIN ciudadano c
      ON c.id_ciudadano = s.id_ciudadano
    INNER JOIN tramite t
      ON t.id_tramite = s.id_tramite
    INNER JOIN asignacion_solicitud a
      ON a.id_solicitud = s.id_solicitud
      AND a.estado = 'ACTIVA'
    INNER JOIN funcionario f
      ON f.id_funcionario = a.id_funcionario
    INNER JOIN usuario uf
      ON uf.id_usuario = f.id_usuario
    INNER JOIN funcionario fs
      ON fs.id_funcionario = a.id_supervisor
    INNER JOIN usuario us
      ON us.id_usuario = fs.id_usuario
    LEFT JOIN historial_estado h
      ON h.id_solicitud = s.id_solicitud
    WHERE s.codigo_solicitud = ANY($1::varchar[])
    GROUP BY
      s.id_solicitud,
      t.nombre,
      c.nombres,
      c.apellidos,
      uf.nombre_usuario,
      us.nombre_usuario
    ORDER BY s.codigo_solicitud
  `, [datosSolicitudes.map((s) => s.codigo)]);

  if (verificacion.rows.length !== 3) {
    throw new Error("No se pudieron verificar las tres solicitudes DEMO.");
  }

  await cliente.query("COMMIT");
  transaccionIniciada = false;

  console.log(JSON.stringify(verificacion.rows, null, 2));
  console.log("\nOK: ciudadano y tres solicitudes DEMO preparados.");

} catch (error) {
  if (transaccionIniciada && cliente) {
    await cliente.query("ROLLBACK");
    console.error("\nROLLBACK: todos los cambios fueron revertidos.");
  }

  console.error("\nERROR:", error.message);
  process.exitCode = 1;

} finally {
  if (cliente) {
    cliente.release();
  }

  await pool.end();
}
