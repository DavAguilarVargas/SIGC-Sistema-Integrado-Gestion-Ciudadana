import bcrypt from "bcryptjs";
import fs from "node:fs/promises";
import path from "node:path";
import {
  createHash,
  randomBytes,
  randomInt,
  timingSafeEqual,
} from "node:crypto";

import * as accesoRepository from "./acceso.repository.js";
import {
  ejecutarTransaccion,
  establecerContextoSesion,
} from "../../config/database.transaction.js";
import {
  verificarIdentidadSegip,
  validarCredencialCiudadaniaDigital,
  verificarPruebaVidaBiometrica,
} from "./identidad.simulador.js";
import {
  normalizarCelularBolivia,
  enmascararCelular,
  enviarPinCelular,
} from "./notificacion.sms.js";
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

const ERROR_GENERICO_VERIFICACION =
  "No se pudo verificar la identidad con los datos ingresados.";

function generarCodigoOtp() {
  return String(randomInt(100000, 1000000)); // 6 dígitos criptográficamente seguros
}

function hashSha256(valor) {
  return createHash("sha256").update(String(valor), "utf8").digest("hex");
}

function compararHashesSeguro(hashA, hashB) {
  const bufA = Buffer.from(hashA, "hex");
  const bufB = Buffer.from(hashB, "hex");
  return bufA.length === bufB.length && timingSafeEqual(bufA, bufB);
}

async function verificarCaptchaTurnstile(tokenCaptcha, ipOrigen) {
  if (!tokenCaptcha || typeof tokenCaptcha !== "string") {
    throw crearErrorServicio("Completa la verificacion de seguridad.", 400);
  }

  // En desarrollo puedes permitir un token de prueba si no hay clave configurada
  if (!process.env.TURNSTILE_SECRET_KEY) return true;

  const resp = await fetch(
    "https://challenges.cloudflare.com/turnstile/v0/siteverify",
    {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        secret: process.env.TURNSTILE_SECRET_KEY,
        response: tokenCaptcha,
        remoteip: ipOrigen,
      }),
    }
  );

  const data = await resp.json();
  if (!data.success) {
    throw crearErrorServicio("Verificacion anti-bots invalida.", 400);
  }
  return true;
}

// ============================================================
// PASO 1: VALIDACION SEGIP + GENERACION DE OTP (NO CREA SESION)
// ============================================================

// ============================================================
// PASO 1 REGISTRO: VALIDACION SEGIP + CELULAR (NO CREA SESION)
// ============================================================

export async function iniciarRegistroCiudadano(
  datos = {},
  ipOrigen = "127.0.0.1"
) {
  await verificarCaptchaTurnstile(datos.captcha_token, ipOrigen);

  const numeroDocumento = String(datos.numero_documento || "").trim();
  const complemento = String(datos.complemento || "").trim();
  const nombres = String(datos.nombres || "").trim();
  const apellidos = String(datos.apellidos || "").trim();
  const fechaNacimiento = String(datos.fecha_nacimiento || "").trim();
  const correo = String(datos.correo || "").trim().toLowerCase();
  const celular = normalizarCelularBolivia(datos.celular);
  const nombreUsuarioInput = String(datos.nombre_usuario || "").trim();
  
  const contrasena = validarContrasena(datos.contrasena);

  if (!correo || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo) || correo.length > 150) {
    throw crearErrorServicio("Ingresa un correo electronico valido.", 400);
  }

  if (!celular) {
    throw crearErrorServicio(
      "Ingresa un numero de celular boliviano valido (8 digitos iniciando en 6 o 7).",
      400
    );
  }

  if (contrasena.length < 8) {
    throw crearErrorServicio(
      "La contrasena debe tener al menos 8 caracteres.",
      400
    );
  }

  const intentos = await accesoRepository.contarIntentosRegistroRecientes({
    numeroDocumento,
    ipOrigen,
  });

  if (intentos.intentos_ip >= 5 || intentos.intentos_ci >= 5) {
    throw crearErrorServicio(
      "Demasiados intentos. Espera 15 minutos antes de volver a intentarlo.",
      429
    );
  }

  const validacionSegip = await verificarIdentidadSegip({
    numeroDocumento,
    complemento,
    nombres,
    apellidos,
    fechaNacimiento,
  });

  if (!validacionSegip.verificado) {
    throw crearErrorServicio(ERROR_GENERICO_VERIFICACION, 422);
  }
const nombreUsuario =
    nombreUsuarioInput ||
    (await generarNombreUsuarioUnico({
      nombres: validacionSegip.nombresOficiales,
      apellidos: validacionSegip.apellidosOficiales,
      numeroDocumento: validacionSegip.documentoNormalizado,
    }));
 

  const disponibilidad = await accesoRepository.verificarDisponibilidadCuenta({
    nombreUsuario,
    correo,
    numeroDocumento: validacionSegip.documentoNormalizado,
    celular,
  });

  if (
    disponibilidad.documento_existe ||
    disponibilidad.correo_existe ||
    disponibilidad.usuario_existe ||
    disponibilidad.celular_existe
  ) {
    throw crearErrorServicio(ERROR_GENERICO_VERIFICACION, 422);
  }

  const claveHash = await bcrypt.hash(contrasena, 10);

  const solicitud = await accesoRepository.crearSolicitudRegistroPendiente({
    numeroDocumento: validacionSegip.documentoNormalizado,
    nombres: validacionSegip.nombresOficiales,
    apellidos: validacionSegip.apellidosOficiales,
    fechaNacimiento: validacionSegip.fechaNacimiento,
    fuenteVerificacion: validacionSegip.fuente,
    nombreUsuario,
    correo,
    celular,
    claveHash,
    ipOrigen,
    minutosVigencia: 15,
  });

  return {
    id_solicitud: solicitud.id_solicitud,
    fecha_expiracion: solicitud.fecha_expiracion,
    celular_enmascarado: enmascararCelular(celular),
    mensaje:
      "Identidad SEGIP validada. Continua con la captura en vivo junto a tu Cédula de Identidad.",
  };
}
// ============================================================
// PASO 2: CONFIRMAR OTP -> CREAR CUENTA Y EMITIR SESION
// ============================================================

// ============================================================
// PASO 2 REGISTRO: BIOMETRIA DOCUMENTAL (SELFIE + CI) -> ACTIVAR CUENTA
// ============================================================

export async function confirmarRegistroCiudadano({
  id_solicitud,
  archivoBiometrico,
} = {}) {
  if (!id_solicitud) {
    throw crearErrorServicio("La solicitud de registro no es valida.", 400);
  }

  if (!archivoBiometrico?.buffer) {
    throw crearErrorServicio(
      "Debes capturar la fotografía sosteniendo tu Cédula de Identidad.",
      400
    );
  }

  return ejecutarTransaccion(async (client) => {
    const solicitud = await accesoRepository.obtenerSolicitudRegistroPendiente(
      id_solicitud,
      client
    );

    if (
      !solicitud ||
      solicitud.consumido ||
      new Date(solicitud.fecha_expiracion) <= new Date()
    ) {
      throw crearErrorServicio(
        "La solicitud ha expirado o ya fue procesada. Inicia el registro nuevamente.",
        410
      );
    }

    // 1. Validar prueba de vida y calcular SHA-256 de la captura
    const resultadoBiometria = await verificarPruebaVidaBiometrica({
      bufferImagen: archivoBiometrico.buffer,
      mimeType: archivoBiometrico.mimetype,
      numeroDocumento: solicitud.numero_documento,
    });

    if (!resultadoBiometria.verificado) {
      throw crearErrorServicio(resultadoBiometria.mensaje, 422);
    }

    // 2. Guardar evidencia en almacenamiento local privado (o subir a Supabase Storage)
    const carpetaEvidencias = path.resolve("uploads", "biometria");
    await fs.mkdir(carpetaEvidencias, { recursive: true });

    const nombreArchivo = `${solicitud.numero_documento}_${Date.now()}_${resultadoBiometria.hashSha256.slice(0, 12)}.jpg`;
    const rutaRelativa = path.join("uploads", "biometria", nombreArchivo);
    await fs.writeFile(path.resolve(rutaRelativa), archivoBiometrico.buffer);

    // 3. Consumir solicitud y crear cuenta ciudadana
    await accesoRepository.marcarSolicitudConsumida(id_solicitud, client);

    const registro = await accesoRepository.registrarCuentaCiudadana(
      {
        nombreUsuario: solicitud.nombre_usuario,
        correo: solicitud.correo,
        celular: solicitud.celular,
        claveHash: solicitud.clave_hash,
        numeroDocumento: solicitud.numero_documento,
        nombres: solicitud.nombres,
        apellidos: solicitud.apellidos,
        fechaNacimiento: solicitud.fecha_nacimiento,
        fuenteVerificacion: solicitud.fuente_verificacion,
        evidenciaBiometricaHash: resultadoBiometria.hashSha256,
        evidenciaBiometricaRuta: rutaRelativa,
      },
      client
    );

    // 4. Emitir sesión y activar contexto CIUDADANO
    const tokenSesion = generarTokenSesion();
    const tokenHash = calcularHashToken(tokenSesion);
    const fechaExpiracion = new Date(
      Date.now() + DURACION_SESION_MINUTOS * 60 * 1000
    );

    const sesion = await accesoRepository.crearSesion(
      { idUsuario: registro.usuario.id_usuario, tokenHash, fechaExpiracion },
      client
    );

    await establecerContextoSesion(client, tokenHash);

    const seleccion = await accesoRepository.seleccionarContexto(
      sesion.id_sesion,
      registro.usuario.id_usuario,
      registro.id_usuario_rol,
      client
    );

    const contextos = await accesoRepository.obtenerContextosDisponibles(
      registro.usuario.id_usuario,
      client
    );

    const permisos = await accesoRepository.obtenerPermisosContexto(
      registro.usuario.id_usuario,
      registro.id_usuario_rol,
      client
    );

    return {
      tokenSesion,
      usuario: {
        id_usuario: registro.usuario.id_usuario,
        nombre_usuario: registro.usuario.nombre_usuario,
        correo: registro.usuario.correo,
        tiene_perfil_ciudadano: true,
        tiene_perfil_funcionario: false,
        ciudadano: registro.ciudadano,
      },
      sesion: {
        id_sesion: sesion.id_sesion,
        id_usuario_rol_activo:
          seleccion?.id_usuario_rol_activo ?? registro.id_usuario_rol,
        fecha_creacion: sesion.fecha_creacion,
        fecha_expiracion: sesion.fecha_expiracion,
        ultima_actividad:
          seleccion?.ultima_actividad ?? sesion.ultima_actividad,
      },
      contextoActivo: contextos.find(
        (c) => Number(c.id_usuario_rol) === Number(registro.id_usuario_rol)
      ),
      permisos,
      contextos,
    };
  });
}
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
// ============================================================
// 7. REGISTRO CIUDADANO CON CONTRASTACION SEGIP (CU-02)
// ============================================================

export async function registrarCiudadano(datos = {}) {
  if (datos === null || typeof datos !== "object" || Array.isArray(datos)) {
    throw crearErrorServicio("Los datos de registro no son validos.");
  }

  const numeroDocumento = String(datos.numero_documento || "").trim();
  const complemento = String(datos.complemento || "").trim();
  const nombres = String(datos.nombres || "").trim();
  const apellidos = String(datos.apellidos || "").trim();
  const fechaNacimiento = String(datos.fecha_nacimiento || "").trim();
  const correo = String(datos.correo || "").trim().toLowerCase();
  const nombreUsuarioInput = String(datos.nombre_usuario || "").trim();
  const contrasena = validarContrasena(datos.contrasena);

  if (!correo || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo) || correo.length > 150) {
    throw crearErrorServicio("Ingresa un correo electronico valido.");
  }

  if (contrasena.length < 8) {
    throw crearErrorServicio(
      "La contrasena debe tener al menos 8 caracteres."
    );
  }

  // 1. Contrastar identidad con el adaptador simulado SEGIP (RN-03 / CP-01 / CP-02)
  const validacionSegip = await verificarIdentidadSegip({
    numeroDocumento,
    complemento,
    nombres,
    apellidos,
    fechaNacimiento,
  });

  if (!validacionSegip.verificado) {
    throw crearErrorServicio(validacionSegip.mensaje, 422);
  }

  const nombreUsuario =
    nombreUsuarioInput ||
    `ci_${validacionSegip.documentoNormalizado.toLowerCase().replace(/[^a-z0-9]/g, "")}`;

  if (!/^[a-zA-Z0-9._-]{4,50}$/.test(nombreUsuario)) {
    throw crearErrorServicio(
      "El nombre de usuario debe tener entre 4 y 50 caracteres (letras, numeros, punto, guion o guion bajo)."
    );
  }

  const claveHash = await bcrypt.hash(contrasena, 10);

  return ejecutarTransaccion(async (client) => {
    const disponibilidad = await accesoRepository.verificarDisponibilidadCuenta(
      {
        nombreUsuario,
        correo,
        numeroDocumento: validacionSegip.documentoNormalizado,
      },
      client
    );

    if (disponibilidad.documento_existe) {
      throw crearErrorServicio(
        "Ya existe una cuenta registrada con esta Cedula de Identidad.",
        409
      );
    }

    if (disponibilidad.correo_existe) {
      throw crearErrorServicio(
        "El correo electronico ya se encuentra registrado en el sistema.",
        409
      );
    }

    if (disponibilidad.usuario_existe) {
      throw crearErrorServicio(
        "El nombre de usuario ya esta en uso. Elige otro identificador.",
        409
      );
    }

    const registro = await accesoRepository.registrarCuentaCiudadana(
      {
        nombreUsuario,
        correo,
        claveHash,
        numeroDocumento: validacionSegip.documentoNormalizado,
        nombres: validacionSegip.nombresOficiales,
        apellidos: validacionSegip.apellidosOficiales,
        fechaNacimiento: validacionSegip.fechaNacimiento,
        fuenteVerificacion: validacionSegip.fuente,
      },
      client
    );

    // Iniciar sesion automaticamente y activar su contexto CIUDADANO
    const tokenSesion = generarTokenSesion();
    const tokenHash = calcularHashToken(tokenSesion);
    const fechaExpiracion = new Date(
      Date.now() + DURACION_SESION_MINUTOS * 60 * 1000
    );

    const sesion = await accesoRepository.crearSesion(
      {
        idUsuario: registro.usuario.id_usuario,
        tokenHash,
        fechaExpiracion,
      },
      client
    );

    await establecerContextoSesion(client, tokenHash);

    const seleccion = await accesoRepository.seleccionarContexto(
      sesion.id_sesion,
      registro.usuario.id_usuario,
      registro.id_usuario_rol,
      client
    );

    const contextos = await accesoRepository.obtenerContextosDisponibles(
      registro.usuario.id_usuario,
      client
    );

    const contextoActivo = contextos.find(
      (c) => Number(c.id_usuario_rol) === Number(registro.id_usuario_rol)
    );

    const permisos = await accesoRepository.obtenerPermisosContexto(
      registro.usuario.id_usuario,
      registro.id_usuario_rol,
      client
    );

    return {
      tokenSesion,
      usuario: {
        id_usuario: registro.usuario.id_usuario,
        nombre_usuario: registro.usuario.nombre_usuario,
        correo: registro.usuario.correo,
        tiene_perfil_ciudadano: true,
        tiene_perfil_funcionario: false,
        ciudadano: registro.ciudadano,
      },
      sesion: {
        id_sesion: sesion.id_sesion,
        id_usuario_rol_activo: seleccion?.id_usuario_rol_activo ?? registro.id_usuario_rol,
        fecha_creacion: sesion.fecha_creacion,
        fecha_expiracion: sesion.fecha_expiracion,
        ultima_actividad: seleccion?.ultima_actividad ?? sesion.ultima_actividad,
      },
      contextoActivo,
      permisos,
      contextos,
    };
  });
}

// ============================================================
// 8. ACCESO POR CIUDADANIA DIGITAL Y HOMOLOGACION POR CI (CU-04)
// ============================================================

// acceso.service.js
// ============================================================
// 8. ACCESO POR CIUDADANIA DIGITAL Y AUTO-APROVISIONAMIENTO JIT (CU-04)
// ============================================================
function enmascararCorreo(correo) {
  const [usuario, dominio] = String(correo || "").split("@");
  if (!usuario || !dominio) return "***";
  const visible = usuario.slice(0, 2);
  return `${visible}***@${dominio}`;
}

// ============================================================
// 8. ACCESO POR CIUDADANIA DIGITAL EN 2 PASOS (CU-04 + 2FA)
// ============================================================
// ============================================================
// ============================================================
// 7. ACCESO POR CIUDADANIA DIGITAL EN 2 PASOS (JIT + PIN CELULAR)
// ============================================================

export async function iniciarAutenticacionCiudadaniaDigital(
  datos = {},
  ipOrigen = "127.0.0.1"
) {
  if (datos === null || typeof datos !== "object" || Array.isArray(datos)) {
    throw crearErrorServicio(
      "Los datos de Ciudadania Digital no son validos."
    );
  }

  const validacionCd = await validarCredencialCiudadaniaDigital({
    numeroDocumento: datos.numero_documento,
    complemento: datos.complemento,
    pinCiudadania: datos.pin_ciudadania,
  });

  if (!validacionCd.autenticado) {
    throw crearErrorServicio(validacionCd.mensaje, 401);
  }

  const ciudadanoExistente = await accesoRepository.buscarCiudadanoPorDocumento(
    validacionCd.documentoNormalizado
  );

  if (ciudadanoExistente && ciudadanoExistente.estado_usuario !== "ACTIVO") {
    throw crearErrorServicio(
      "La cuenta ciudadana asociada no se encuentra habilitada.",
      403
    );
  }

  const celularDestino =
    ciudadanoExistente?.celular || validacionCd.celular;

  if (!celularDestino) {
    throw crearErrorServicio(
      "No se encontro un numero de celular vinculado en Ciudadania Digital.",
      422
    );
  }

  const intentos = await accesoRepository.contarDesafiosAuthRecientes({
    numeroDocumento: validacionCd.documentoNormalizado,
    ipOrigen,
  });

  if (intentos.intentos_ip >= 8 || intentos.intentos_ci >= 5) {
    throw crearErrorServicio(
      "Demasiados intentos de verificacion. Espera 15 minutos antes de continuar.",
      429
    );
  }

  const nombresReales =
    ciudadanoExistente?.nombres || validacionCd.nombresOficiales;
  const apellidosReales =
    ciudadanoExistente?.apellidos || validacionCd.apellidosOficiales;
  const fechaNacReal = formatearFechaSoloDia(
    ciudadanoExistente?.fecha_nacimiento || validacionCd.fechaNacimiento
  );

  // Previsualizar el usuario existente o el usuario único que se le asignará
  const usuarioSigc =
    ciudadanoExistente?.nombre_usuario ||
    (await generarNombreUsuarioUnico({
      nombres: nombresReales,
      apellidos: apellidosReales,
      numeroDocumento: validacionCd.documentoNormalizado,
    }));

  const codigoOtp = generarCodigoOtp();
  const otpHash = hashSha256(codigoOtp);

  const desafio = await accesoRepository.crearDesafioAutenticacion({
    idUsuario: ciudadanoExistente?.id_usuario ?? null,
    idCiudadano: ciudadanoExistente?.id_ciudadano ?? null,
    numeroDocumento: validacionCd.documentoNormalizado,
    identificadorCd: validacionCd.identificadorCd,
    nivelVerificacion: validacionCd.nivelVerificacion || "ALTO",
    celularDestino,
    nombres: nombresReales,
    apellidos: apellidosReales,
    fechaNacimiento: fechaNacReal,
    correoCd: ciudadanoExistente?.correo || validacionCd.correo,
    otpHash,
    ipOrigen,
    minutosVigencia: 5,
  });

  await enviarPinCelular({
    celular: celularDestino,
    codigoOtp,
  });

  const celularEnmascarado = enmascararCelular(celularDestino);
  const nombreCompleto = `${nombresReales} ${apellidosReales}`.trim();

  return {
    id_desafio: desafio.id_desafio,
    fecha_expiracion: desafio.fecha_expiracion,
    celular_enmascarado: celularEnmascarado,
    es_nuevo_registro_jit: !ciudadanoExistente,
    mensaje: `Enviamos un PIN de 6 digitos a tu celular vinculado en Ciudadania Digital (${celularEnmascarado}).`,
    verificacion: {
      cedula_identidad: validacionCd.documentoNormalizado,
      nombres: nombresReales,
      apellidos: apellidosReales,
      nombre_completo: nombreCompleto,
      fecha_nacimiento: fechaNacReal,
      usuario_sigc: usuarioSigc,
      identidad_verificada: `${nombreCompleto} · Nac. ${fechaNacReal} (padrón validado).`,
      nivel_autenticacion:
        "Ciudadanía Digital (ALTO — validez legal para trámites).",
      nivel_verificacion: validacionCd.nivelVerificacion || "ALTO",
    },
  };
}

export async function confirmarAutenticacionCiudadaniaDigital({
  id_desafio,
  codigo_otp,
} = {}) {
  if (!id_desafio || !/^\d{6}$/.test(String(codigo_otp || "").trim())) {
    throw crearErrorServicio("El PIN de verificacion no es valido.", 400);
  }

  const otpHashIngresado = hashSha256(String(codigo_otp).trim());
  const claveHashJit = await bcrypt.hash(randomBytes(24).toString("hex"), 10);

  return ejecutarTransaccion(async (client) => {
    const desafio = await accesoRepository.obtenerDesafioAutenticacion(
      id_desafio,
      client
    );

    if (
      !desafio ||
      desafio.consumido ||
      new Date(desafio.fecha_expiracion) <= new Date()
    ) {
      throw crearErrorServicio(
        "El PIN ha expirado o ya no es valido. Inicia la verificacion nuevamente.",
        410
      );
    }

    if (desafio.id_usuario && desafio.estado_usuario !== "ACTIVO") {
      throw crearErrorServicio(
        "La cuenta ciudadana asociada no se encuentra habilitada.",
        403
      );
    }

    if (!compararHashesSeguro(desafio.otp_hash, otpHashIngresado)) {
      const estado = await accesoRepository.registrarIntentoDesafioFallido(
        id_desafio,
        client
      );
      const restantes = Math.max(0, 3 - estado.intentos_otp);

      throw crearErrorServicio(
        restantes > 0
          ? `PIN incorrecto. Te quedan ${restantes} intento(s).`
          : "Superaste el limite de intentos. Vuelve a validar tu Ciudadania Digital.",
        restantes > 0 ? 401 : 410
      );
    }

    await accesoRepository.marcarDesafioConsumido(id_desafio, client);

    let idUsuario = desafio.id_usuario;
    let idCiudadano = desafio.id_ciudadano;
    let nombreUsuario = desafio.nombre_usuario;
    let correo = desafio.correo;
    let registroJitCreado = false;

    const fechaNacReal = formatearFechaSoloDia(desafio.fecha_nacimiento);
    const nombreCompleto = `${desafio.nombres} ${desafio.apellidos}`.trim();

    // Si el ciudadano aún no existía en PostgreSQL, crear su cuenta con usuario único
    if (!idUsuario) {
      const nombreUsuarioJit = await generarNombreUsuarioUnico(
        {
          nombres: desafio.nombres,
          apellidos: desafio.apellidos,
          numeroDocumento: desafio.numero_documento,
        },
        client
      );

      const correoBase =
        desafio.correo || `${nombreUsuarioJit}@ciudadaniadigital.gob.bo`;
      const disp = await accesoRepository.verificarDisponibilidadCuenta(
        {
          nombreUsuario: nombreUsuarioJit,
          correo: correoBase,
          numeroDocumento: desafio.numero_documento,
          celular: desafio.celular_destino,
        },
        client
      );

      const correoJit = disp.correo_existe
        ? `${nombreUsuarioJit}@ciudadaniadigital.gob.bo`
        : correoBase;

      const alta = await accesoRepository.registrarCuentaCiudadana(
        {
          nombreUsuario: nombreUsuarioJit,
          correo: correoJit,
          celular: desafio.celular_destino,
          claveHash: claveHashJit,
          numeroDocumento: desafio.numero_documento,
          nombres: desafio.nombres,
          apellidos: desafio.apellidos,
          fechaNacimiento: fechaNacReal,
          fuenteVerificacion: "CIUDADANIA_DIGITAL_JIT",
        },
        client
      );

      idUsuario = alta.usuario.id_usuario;
      idCiudadano = alta.ciudadano.id_ciudadano;
      nombreUsuario = alta.usuario.nombre_usuario;
      correo = alta.usuario.correo;
      registroJitCreado = true;
    }

    const tokenSesion = generarTokenSesion();
    const tokenHash = calcularHashToken(tokenSesion);
    const fechaExpiracion = new Date(
      Date.now() + DURACION_SESION_MINUTOS * 60 * 1000
    );

    const sesion = await accesoRepository.crearSesion(
      {
        idUsuario,
        tokenHash,
        fechaExpiracion,
      },
      client
    );

    await establecerContextoSesion(client, tokenHash);

    const contextos = await accesoRepository.obtenerContextosDisponibles(
      idUsuario,
      client
    );

    if (!Array.isArray(contextos) || contextos.length === 0) {
      throw crearErrorServicio(
        "La cuenta no tiene asignaciones de acceso activas.",
        403
      );
    }

    await accesoRepository.registrarAuditoriaAcceso(
      {
        idUsuario,
        operacion: registroJitCreado
          ? "ALTA_JIT_Y_LOGIN_CIUDADANIA_DIGITAL"
          : "LOGIN_CIUDADANIA_DIGITAL_2FA",
        entidadAfectada: "sesion_usuario",
        idElementoAfectado: sesion.id_sesion,
        detalle: {
          mecanismo: "CIUDADANIA_DIGITAL_2FA",
          registro_jit: registroJitCreado,
          usuario_generado: nombreUsuario,
          identificador_cd: desafio.identificador_cd,
          nivel_verificacion: desafio.nivel_verificacion,
          numero_documento: desafio.numero_documento,
          celular_destino: desafio.celular_destino,
        },
      },
      client
    );

    return {
      tokenSesion,
      usuario: {
        id_usuario: idUsuario,
        nombre_usuario: nombreUsuario,
        correo,
        tiene_perfil_ciudadano: true,
        tiene_perfil_funcionario: contextos.some(
          (c) => c.tiene_perfil_funcionario
        ),
        ciudadano: {
          id_ciudadano: idCiudadano,
          numero_documento: desafio.numero_documento,
          nombres: desafio.nombres,
          apellidos: desafio.apellidos,
        },
      },
      verificacion: {
        cedula_identidad: desafio.numero_documento,
        nombres: desafio.nombres,
        apellidos: desafio.apellidos,
        nombre_completo: nombreCompleto,
        fecha_nacimiento: fechaNacReal,
        usuario_sigc: nombreUsuario,
        identidad_verificada: `${nombreCompleto} · Nac. ${fechaNacReal} (padrón validado).`,
        nivel_autenticacion:
          "Ciudadanía Digital (ALTO — validez legal para trámites).",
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
function formatearFechaSoloDia(valor) {
  if (!valor) return "";
  if (valor instanceof Date && !Number.isNaN(valor.getTime())) {
    return valor.toISOString().split("T")[0];
  }
  const texto = String(valor).trim();
  return texto.includes("T") ? texto.split("T")[0] : texto;
}

function limpiarSegmentoUsuario(texto) {
  return String(texto || "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ñ/g, "n")
    .replace(/[^a-z0-9]/g, "");
}

async function generarNombreUsuarioUnico(
  { nombres, apellidos, numeroDocumento },
  client = undefined
) {
  const primerNombre = limpiarSegmentoUsuario(
    String(nombres || "").trim().split(/\s+/)[0]
  );
  const primerApellido = limpiarSegmentoUsuario(
    String(apellidos || "").trim().split(/\s+/)[0]
  );
  const digitosCi = String(numeroDocumento || "").replace(/\D/g, "");
  const sufijoCi = digitosCi.slice(-4) || "0000";

  const baseIdentidad = [primerNombre, primerApellido]
    .filter(Boolean)
    .join(".");

  // Ejemplo: carlos.mendoza.9201 (máximo 50 caracteres)
  const base = (
    baseIdentidad ? `${baseIdentidad}.${sufijoCi}` : `ciudadano.${digitosCi}`
  ).slice(0, 44);

  let candidato = base;
  let contador = 2;

  while (await accesoRepository.existeNombreUsuario(candidato, client)) {
    candidato = `${base}_${contador}`;
    contador += 1;
  }

  return candidato;
}