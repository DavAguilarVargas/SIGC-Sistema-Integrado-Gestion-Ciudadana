import dotenv from "dotenv";
import bcrypt from "bcryptjs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const directorioScript = dirname(fileURLToPath(import.meta.url));

dotenv.config({
  path: resolve(directorioScript, "../.env"),
});

if (
  process.env.NODE_ENV === "production" ||
  process.env.SIGC_ALLOW_DEMO_SEED !== "true"
) {
  throw new Error(
    "Aprovisionamiento bloqueado. Solo se permite en desarrollo."
  );
}

const passwordLucia = process.env.SIGC_DEMO_LUCIA_PASSWORD;
const passwordMarco = process.env.SIGC_DEMO_MARCO_PASSWORD;

if (
  !passwordLucia ||
  !passwordMarco ||
  passwordLucia.length < 10 ||
  passwordMarco.length < 10
) {
  throw new Error(
    "Faltan contraseñas de desarrollo válidas."
  );
}

const { pool } = await import("../src/config/database.js");

const cuentas = [
  {
    nombreUsuario: "lucia.fernandez",
    correo: "lucia.fernandez@sigc.test",
    password: passwordLucia,
    codigoFuncionario: "SIGC-DEMO-FUN-001",
    cargo: "Funcionaria de gestión de trámites",
    rol: "FUNCIONARIO_INSTITUCIONAL",
    alcance: "UNIDAD",
    asignarUnidad: true,
  },
  {
    nombreUsuario: "marco.vargas",
    correo: "marco.vargas@sigc.test",
    password: passwordMarco,
    codigoFuncionario: "SIGC-DEMO-SUP-001",
    cargo: "Supervisor institucional",
    rol: "SUPERVISOR_INSTITUCIONAL",
    alcance: "INSTITUCION",
    asignarUnidad: false,
  },
];

let cliente;
let transaccionIniciada = false;

try {
  cliente = await pool.connect();

  // Generar hashes bcrypt antes de iniciar la transacción.
  for (const cuenta of cuentas) {
    cuenta.claveHash = await bcrypt.hash(cuenta.password, 12);
  }

  await cliente.query("BEGIN");
  transaccionIniciada = true;

  console.log("\n--- Comprobando institución y unidad ---");

  const resultadoInstitucion = await cliente.query(
    `
      SELECT
        i.id_institucion,
        i.nombre AS institucion,
        i.sigla,
        un.id_unidad,
        un.nombre AS unidad
      FROM institucion i
      INNER JOIN unidad_organizativa un
        ON un.id_institucion = i.id_institucion
      WHERE i.sigla = $1
        AND un.id_unidad = $2
        AND i.estado = 'ACTIVA'
        AND un.estado = 'ACTIVA';
    `,
    ["GAMLP-DEMO", 2]
  );

  if (resultadoInstitucion.rows.length !== 1) {
    throw new Error(
      "No se encontró la institución GAMLP-DEMO con la unidad activa esperada."
    );
  }

  const institucion = resultadoInstitucion.rows[0];

  console.log(institucion);

  console.log("\n--- Comprobando roles ---");

  const resultadoRoles = await cliente.query(
    `
      SELECT id_rol, nombre
      FROM rol
      WHERE nombre = ANY($1::varchar[]);
    `,
    [[
      "FUNCIONARIO_INSTITUCIONAL",
      "SUPERVISOR_INSTITUCIONAL",
    ]]
  );

  const roles = new Map(
    resultadoRoles.rows.map((rol) => [rol.nombre, rol.id_rol])
  );

  for (const cuenta of cuentas) {
    if (!roles.has(cuenta.rol)) {
      throw new Error(`No existe el rol ${cuenta.rol}.`);
    }
  }

  console.log(JSON.stringify(resultadoRoles.rows, null, 2));

  console.log("\n--- Comprobando duplicados ---");

  const nombres = cuentas.map((cuenta) => cuenta.nombreUsuario);
  const correos = cuentas.map((cuenta) => cuenta.correo);
  const codigos = cuentas.map((cuenta) => cuenta.codigoFuncionario);

  const usuariosExistentes = await cliente.query(
    `
      SELECT nombre_usuario, correo
      FROM usuario
      WHERE LOWER(nombre_usuario) = ANY($1::text[])
         OR LOWER(correo) = ANY($2::text[]);
    `,
    [nombres, correos]
  );

  if (usuariosExistentes.rows.length > 0) {
    throw new Error(
      "Ya existe alguna cuenta con los identificadores solicitados. No se modificó ninguna cuenta."
    );
  }

  const codigosExistentes = await cliente.query(
    `
      SELECT codigo_funcionario
      FROM funcionario
      WHERE codigo_funcionario = ANY($1::varchar[]);
    `,
    [codigos]
  );

  if (codigosExistentes.rows.length > 0) {
    throw new Error(
      "Ya existe alguno de los códigos de funcionario. No se modificaron registros."
    );
  }

  console.log("OK: no existen duplicados.");

  console.log("\n--- Creando usuarios y asignaciones ---");

  for (const cuenta of cuentas) {
    const resultadoUsuario = await cliente.query(
      `
        INSERT INTO usuario (
          nombre_usuario,
          correo,
          clave_hash,
          estado
        )
        VALUES ($1, $2, $3, 'ACTIVO')
        RETURNING id_usuario;
      `,
      [
        cuenta.nombreUsuario,
        cuenta.correo,
        cuenta.claveHash,
      ]
    );

    const idUsuario = resultadoUsuario.rows[0].id_usuario;

    const resultadoFuncionario = await cliente.query(
      `
        INSERT INTO funcionario (
          id_usuario,
          codigo_funcionario,
          cargo,
          estado
        )
        VALUES ($1, $2, $3, 'ACTIVO')
        RETURNING id_funcionario;
      `,
      [
        idUsuario,
        cuenta.codigoFuncionario,
        cuenta.cargo,
      ]
    );

    const idFuncionario =
      resultadoFuncionario.rows[0].id_funcionario;

    // Ambos funcionarios pertenecen a la unidad 2.
    // El supervisor tendrá alcance de rol institucional,
    // pero conserva su asignación organizativa.
    await cliente.query(
      `
        INSERT INTO funcionario_unidad (
          id_funcionario,
          id_unidad,
          estado
        )
        VALUES ($1, $2, 'ACTIVO');
      `,
      [idFuncionario, institucion.id_unidad]
    );

    const idUnidadRol = cuenta.asignarUnidad
      ? institucion.id_unidad
      : null;

    await cliente.query(
      `
        INSERT INTO usuario_rol (
          id_usuario,
          id_rol,
          estado,
          alcance,
          id_institucion,
          id_unidad
        )
        VALUES ($1, $2, 'ACTIVO', $3, $4, $5);
      `,
      [
        idUsuario,
        roles.get(cuenta.rol),
        cuenta.alcance,
        institucion.id_institucion,
        idUnidadRol,
      ]
    );

    console.log(
      `OK: ${cuenta.nombreUsuario} creado con rol ${cuenta.rol}.`
    );
  }

  console.log("\n--- Verificando asignaciones creadas ---");

  const verificacion = await cliente.query(
    `
      SELECT
        u.nombre_usuario,
        u.correo,
        u.estado AS estado_usuario,
        f.codigo_funcionario,
        f.estado AS estado_funcionario,
        r.nombre AS rol,
        ur.alcance,
        ur.estado AS estado_rol,
        i.sigla,
        ur.id_unidad,
        fu.estado AS estado_asignacion_unidad
      FROM usuario u
      INNER JOIN funcionario f
        ON f.id_usuario = u.id_usuario
      INNER JOIN funcionario_unidad fu
        ON fu.id_funcionario = f.id_funcionario
      INNER JOIN usuario_rol ur
        ON ur.id_usuario = u.id_usuario
      INNER JOIN rol r
        ON r.id_rol = ur.id_rol
      INNER JOIN institucion i
        ON i.id_institucion = ur.id_institucion
      WHERE u.nombre_usuario = ANY($1::varchar[])
        AND u.estado = 'ACTIVO'
        AND f.estado = 'ACTIVO'
        AND fu.estado = 'ACTIVO'
        AND fu.fecha_fin IS NULL
        AND ur.estado = 'ACTIVO'
        AND ur.fecha_fin IS NULL
      ORDER BY u.nombre_usuario;
    `,
    [nombres]
  );

  if (verificacion.rows.length !== 2) {
    throw new Error(
      "La verificación final no encontró las dos asignaciones activas."
    );
  }

  await cliente.query("COMMIT");
  transaccionIniciada = false;

  console.log("\n========== CUENTAS CREADAS ==========");
  console.log(JSON.stringify(verificacion.rows, null, 2));

  console.log("\nOK: ambas cuentas fueron creadas y verificadas.");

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
