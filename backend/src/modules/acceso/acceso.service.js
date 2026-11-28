import bcrypt from "bcryptjs";
import { createHash, randomBytes } from "node:crypto";

import * as accesoRepository from "./acceso.repository.js";

import {
  ejecutarTransaccion,
  establecerContextoSesion,
} from "../../config/database.transaction.js";

// ============================================================
// CONFIGURACION DE SESIONES
// ============================================================

function leerMinutosConfiguracion(nombre, valorPredeterminado) {
  const valor = process.env[nombre];

  if (valor === undefined || valor.trim() === "") {
    return valorPredeterminado;
  }

  const minutos = Number(valor);

  if (!Number.isSafeInteger(minutos) || minutos <= 0) {
    throw new Error(
      `La variable ${nombre} debe contener un entero positivo.`
    );
  }

  return minutos;
}

const DURACION_SESION_MINUTOS = leerMinutosConfiguracion(
  "SIGC_SESSION_DURATION_MINUTES",
  480
);

const INACTIVIDAD_MAXIMA_MINUTOS = leerMinutosConfiguracion(
  "SIGC_SESSION_IDLE_MINUTES",
  30
);

const INACTIVIDAD_MAXIMA_SEGUNDOS =
  INACTIVIDAD_MAXIMA_MINUTOS * 60;


// ============================================================
// UTILIDADES Y VALIDACIONES
// ============================================================

function crearErrorServicio(mensaje, statusCode = 400) {
  const error = new Error(mensaje);
  error.statusCode = statusCode;

  return error;
}

function validarIdentificador(identificador) {
  if (typeof identificador !== "string") {
    throw crearErrorServicio(
      "El usuario o correo electronico es obligatorio."
    );
  }

  const valor = identificador.trim();

  if (!valor || valor.length > 254) {
    throw crearErrorServicio(
      "El usuario o correo electronico no es valido."
    );
  }

  return valor;
}

function validarContrasena(contrasena) {
  if (
    typeof contrasena !== "string" ||
    contrasena.length === 0
  ) {
    throw crearErrorServicio(
      "La contrasena es obligatoria."
    );
  }

  // No se eliminan espacios: pueden formar parte de la contrasena.
  return contrasena;
}

function validarIdPositivo(valor, nombreCampo) {
  if (
    typeof valor !== "string" &&
    typeof valor !== "number"
  ) {
    throw crearErrorServicio(
      `${nombreCampo} debe ser un identificador valido.`
    );
  }

  if (typeof valor === "string" && valor.trim() === "") {
    throw crearErrorServicio(
      `${nombreCampo} es obligatorio.`
    );
  }

  const id = Number(valor);

  if (!Number.isSafeInteger(id) || id <= 0) {
    throw crearErrorServicio(
      `${nombreCampo} debe ser un entero positivo.`
    );
  }

  return id;
}

// El token original se genera aleatoriamente.
// En PostgreSQL solamente se almacena su hash SHA-256.
function generarTokenSesion() {
  return randomBytes(32).toString("base64url");
}

function calcularHashToken(token) {
  if (
    typeof token !== "string" ||
    !/^[A-Za-z0-9_-]{43}$/.test(token)
  ) {
    return null;
  }

  return createHash("sha256")
    .update(token, "utf8")
    .digest("hex");
}


// ============================================================
// 1. INICIO DE SESION
// ============================================================

export async function iniciarSesion(datos = {}) {
  if (
    datos === null ||
    typeof datos !== "object" ||
    Array.isArray(datos)
  ) {
    throw crearErrorServicio(
      "Los datos de inicio de sesion no son validos."
    );
  }

  const identificador = validarIdentificador(
    datos.identificador
  );

  const contrasena = validarContrasena(
    datos.contrasena
  );

  // Buscar la cuenta antes de abrir una transaccion.
  // La verificacion bcrypt no debe retener una conexion del pool.
  const usuario =
    await accesoRepository.buscarUsuarioPorIdentificador(
      identificador
    );

  // No revelar si una cuenta existe o esta deshabilitada.
  if (
    !usuario ||
    usuario.estado !== "ACTIVO" ||
    typeof usuario.clave_hash !== "string"
  ) {
    throw crearErrorServicio(
      "Credenciales incorrectas o cuenta no habilitada.",
      401
    );
  }

  // La verificacion de contrasena permanece en Node.js.
  const contrasenaCorrecta = await bcrypt.compare(
    contrasena,
    usuario.clave_hash
  );

  if (!contrasenaCorrecta) {
    throw crearErrorServicio(
      "Credenciales incorrectas o cuenta no habilitada.",
      401
    );
  }

  // Generar el token y almacenar solamente su hash.
  const tokenSesion = generarTokenSesion();
  const tokenHash = calcularHashToken(tokenSesion);

  const fechaExpiracion = new Date(
    Date.now() + DURACION_SESION_MINUTOS * 60 * 1000
  );

  return ejecutarTransaccion(async (client) => {
    // Crear primero la sesion dentro de la transaccion.
    const sesion = await accesoRepository.crearSesion({
      idUsuario: usuario.id_usuario,
      tokenHash,
      fechaExpiracion,
    }, client);

    // Establecer el contexto desde una sesion ya existente.
    await establecerContextoSesion(client, tokenHash);

    // Obtener los contextos utilizando la identidad
    // derivada de la sesion vigente.
    const contextos =
      await accesoRepository.obtenerContextosDisponibles(
        usuario.id_usuario,
        client
      );

    // Si no existen contextos, el ROLLBACK eliminara
    // tambien la sesion que acaba de crearse.
    if (!Array.isArray(contextos) || contextos.length === 0) {
      throw crearErrorServicio(
        "La cuenta no tiene asignaciones de acceso activas.",
        403
      );
    }

    // Nunca devolver clave_hash al controlador.
    return {
      tokenSesion,

      usuario: {
        id_usuario: usuario.id_usuario,
        nombre_usuario: usuario.nombre_usuario,
        correo: usuario.correo,
        tiene_perfil_ciudadano:
          usuario.tiene_perfil_ciudadano,
        tiene_perfil_funcionario:
          usuario.tiene_perfil_funcionario,
      },

      sesion: {
        id_sesion: sesion.id_sesion,
        fecha_creacion: sesion.fecha_creacion,
        fecha_expiracion: sesion.fecha_expiracion,
        ultima_actividad: sesion.ultima_actividad,
      },

      contextos,
    };
  });
}


// ============================================================
// 2. VALIDACION DE SESION
// ============================================================

async function validarSesionConCliente(tokenHash, client) {
  // El hash de sesion determina el contexto de la transaccion.
  await establecerContextoSesion(client, tokenHash);

  // Comprobar existencia, estado de cuenta, expiracion,
  // revocacion e inactividad maxima.
  const sesion =
    await accesoRepository.buscarSesionValida(
      tokenHash,
      INACTIVIDAD_MAXIMA_SEGUNDOS,
      client
    );

  if (!sesion) {
    return null;
  }

  // Actualizar actividad solamente despues de validar.
  const actividad = await accesoRepository.actualizarActividad(
    sesion.id_sesion,
    sesion.id_usuario,
    INACTIVIDAD_MAXIMA_SEGUNDOS,
    client
  );

  // Puede haber ocurrido una revocacion concurrente.
  if (!actividad) {
    return null;
  }

  let permisos = [];

  if (sesion.id_usuario_rol_activo !== null) {
    permisos =
      await accesoRepository.obtenerPermisosContexto(
        sesion.id_usuario,
        sesion.id_usuario_rol_activo,
        client
      );
  }

  return {
    ...sesion,
    ultima_actividad: actividad.ultima_actividad,
    permisos,
  };
}

export async function validarSesion(tokenSesion) {
  const tokenHash = calcularHashToken(tokenSesion);

  if (!tokenHash) {
    return null;
  }

  return ejecutarTransaccion(async (client) => {
    return validarSesionConCliente(tokenHash, client);
  });
}


// ============================================================
// 3. SELECCION DE CONTEXTO
// ============================================================

export async function seleccionarContexto(
  tokenSesion,
  idUsuarioRol
) {
  const idRolUsuario = validarIdPositivo(
    idUsuarioRol,
    "El ID de asignacion de rol"
  );

  const tokenHash = calcularHashToken(tokenSesion);

  if (!tokenHash) {
    throw crearErrorServicio(
      "La sesion no es valida o ha expirado.",
      401
    );
  }

  return ejecutarTransaccion(async (client) => {
    // Validar la sesion usando el mismo cliente transaccional.
    const sesion = await validarSesionConCliente(
      tokenHash,
      client
    );

    if (!sesion) {
      throw crearErrorServicio(
        "La sesion no es valida o ha expirado.",
        401
      );
    }

    // El repositorio verifica que la asignacion pertenezca
    // al usuario y que continue habilitada.
    const seleccion =
      await accesoRepository.seleccionarContexto(
        sesion.id_sesion,
        sesion.id_usuario,
        idRolUsuario,
        client
      );

    if (!seleccion) {
      throw crearErrorServicio(
        "El contexto solicitado no esta autorizado.",
        403
      );
    }

    // Recuperar nuevamente los contextos disponibles.
    const contextos =
      await accesoRepository.obtenerContextosDisponibles(
        sesion.id_usuario,
        client
      );

    const contextoActivo = contextos.find(
      (contexto) =>
        Number(contexto.id_usuario_rol) === idRolUsuario
    );

    if (!contextoActivo) {
      throw crearErrorServicio(
        "El contexto seleccionado ya no esta disponible.",
        403
      );
    }

    // Los permisos corresponden exclusivamente al contexto activo.
    const permisos =
      await accesoRepository.obtenerPermisosContexto(
        sesion.id_usuario,
        idRolUsuario,
        client
      );

    return {
      usuario: {
        id_usuario: sesion.id_usuario,
        nombre_usuario: sesion.nombre_usuario,
        correo: sesion.correo,
      },

      contextoActivo,

      permisos,

      sesion: {
        id_sesion: seleccion.id_sesion,
        id_usuario_rol_activo:
          seleccion.id_usuario_rol_activo,
        ultima_actividad: seleccion.ultima_actividad,
      },
    };
  });
}


// ============================================================
// 4. CIERRE DE SESION
// ============================================================

export async function cerrarSesion(tokenSesion) {
  const tokenHash = calcularHashToken(tokenSesion);

  if (!tokenHash) {
    return false;
  }

  return ejecutarTransaccion(async (client) => {
    await establecerContextoSesion(client, tokenHash);

    // Solo se revoca una sesion que todavia sea valida.
    const sesion =
      await accesoRepository.buscarSesionValida(
        tokenHash,
        INACTIVIDAD_MAXIMA_SEGUNDOS,
        client
      );

    if (!sesion) {
      return false;
    }

    const revocacion =
      await accesoRepository.revocarSesion(
        sesion.id_sesion,
        sesion.id_usuario,
        client
      );

    return revocacion !== null;
  });
}

// ============================================================
// 5. CONSULTA DE CONTEXTOS DISPONIBLES
// ============================================================

export async function listarContextosDisponibles(tokenSesion) {
  const tokenHash = calcularHashToken(tokenSesion);

  if (!tokenHash) {
    throw crearErrorServicio(
      "La sesion no es valida o ha expirado.",
      401
    );
  }

  return ejecutarTransaccion(async (client) => {
    await establecerContextoSesion(client, tokenHash);

    // Obtener la identidad desde la sesion validada,
    // no desde un identificador proporcionado por el cliente.
    const sesion =
      await accesoRepository.buscarSesionValida(
        tokenHash,
        INACTIVIDAD_MAXIMA_SEGUNDOS,
        client
      );

    if (!sesion) {
      throw crearErrorServicio(
        "La sesion no es valida o ha expirado.",
        401
      );
    }

    return accesoRepository.obtenerContextosDisponibles(
      sesion.id_usuario,
      client
    );
  });
}

// ============================================================
// 6. OPERACIONES CON SESION AUTENTICADA Y CONTEXTO TRANSACCIONAL
// ============================================================

// Ejecutar operaciones protegidas utilizando una unica conexion.
//
// La sesion se valida nuevamente dentro de la transaccion.
// El mismo cliente PostgreSQL recibe el hash de sesion y se
// entrega a todas las consultas de la operacion.
//
// La identidad, el contexto y los permisos provienen de PostgreSQL,
// nunca de identificadores enviados por el navegador.
//
// exigirContextoActivo:
//   true  -> exige que exista un contexto autorizado.
//   false -> permite operaciones autenticadas sin contexto activo.
export async function ejecutarConSesionValida(
  tokenSesion,
  operacion,
  { exigirContextoActivo = true } = {}
) {
  if (typeof operacion !== "function") {
    throw new TypeError(
      "La operacion transaccional debe ser una funcion."
    );
  }

  if (typeof exigirContextoActivo !== "boolean") {
    throw new TypeError(
      "La configuracion del contexto activo no es valida."
    );
  }

  // Reutilizar el mismo algoritmo SHA-256 del modulo de acceso.
  const tokenHash = calcularHashToken(tokenSesion);

  if (!tokenHash) {
    throw crearErrorServicio(
      "La sesion no es valida o ha expirado.",
      401
    );
  }

  return ejecutarTransaccion(async (client) => {
    // Validar sesion, actividad, cuenta, contexto y permisos
    // utilizando la misma conexion transaccional.
    const sesion = await validarSesionConCliente(
      tokenHash,
      client
    );

    if (!sesion) {
      throw crearErrorServicio(
        "La sesion no es valida o ha expirado.",
        401
      );
    }

    // Los servicios institucionales y ciudadanos protegidos
    // requieren un contexto seleccionado y vigente.
    if (
      exigirContextoActivo &&
      (
        sesion.id_usuario_rol_activo == null ||
        !sesion.contexto_activo
      )
    ) {
      throw crearErrorServicio(
        "Debes seleccionar un contexto de acceso.",
        403
      );
    }

    // El servicio recibe la identidad y los permisos vigentes
    // junto con el mismo cliente que contiene app.session_hash.
    return operacion(client, sesion);
  });
}