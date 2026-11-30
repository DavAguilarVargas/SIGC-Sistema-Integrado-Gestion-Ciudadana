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
  normalizarDocumento,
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
// CONFIGURACION DE SESIONES Y CONSTANTES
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

const INACTIVIDAD_MAXIMA_SEGUNDOS = INACTIVIDAD_MAXIMA_MINUTOS * 60;

const ERROR_GENERICO_VERIFICACION =
  "No se pudo verificar la identidad con los datos ingresados.";

const REGEX_UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const REGEX_NOMBRE_USUARIO = /^[a-zA-Z0-9._-]{4,50}$/;

const EXTENSIONES_BIOMETRIA = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
};

function generarCodigoOtp() {
  return String(randomInt(100000, 1000000));
}

function hashSha256(valor) {
  return createHash("sha256").update(String(valor), "utf8").digest("hex");
}

function compararHashesSeguro(hashA, hashB) {
  if (typeof hashA !== "string" || typeof hashB !== "string") {
    return false;
  }
  const bufA = Buffer.from(hashA, "hex");
  const bufB = Buffer.from(hashB, "hex");
  return bufA.length === bufB.length && timingSafeEqual(bufA, bufB);
}

async function verificarCaptchaTurnstile(tokenCaptcha, ipOrigen) {
  if (!tokenCaptcha || typeof tokenCaptcha !== "string") {
    throw crearErrorServicio("Completa la verificacion de seguridad.", 400);
  }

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
// PASO 1 REGISTRO: VALIDACION SEGIP + CELULAR (NO CREA SESION)
// ============================================================

export async function iniciarRegistroCiudadano(
  datos = {},
  ipOrigen = "127.0.0.1"
) {
  if (datos === null || typeof datos !== "object" || Array.isArray(datos)) {
    throw crearErrorServicio("Los datos de registro no son validos.", 400);
  }

  await verificarCaptchaTurnstile(datos.captcha_token, ipOrigen);

  const numeroDocumento = String(datos.numero_documento || "").trim();
  const complemento = String(datos.complemento || "").trim();
  const documentoNormalizadoPrevio = normalizarDocumento(
    numeroDocumento,
    complemento
  );
  const nombres = String(datos.nombres || "").trim();
  const apellidos = String(datos.apellidos || "").trim();
  const fechaNacimiento = String(datos.fecha_nacimiento || "").trim();
  const correo = String(datos.correo || "").trim().toLowerCase();
  const celular = normalizarCelularBolivia(datos.celular);
  const nombreUsuarioInput = String(datos.nombre_usuario || "").trim();
  const contrasena = validarContrasena(datos.contrasena);

  if (
    !correo ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo) ||
    correo.length > 150
  ) {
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

  if (nombreUsuarioInput && !REGEX_NOMBRE_USUARIO.test(nombreUsuarioInput)) {
    throw crearErrorServicio(
      "El nombre de usuario debe tener entre 4 y 50 caracteres (letras, numeros, punto, guion o guion bajo).",
      400
    );
  }

  const intentos = await accesoRepository.contarIntentosRegistroRecientes({
    numeroDocumento: documentoNormalizadoPrevio,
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
// PASO 2 REGISTRO: BIOMETRIA DOCUMENTAL (SELFIE + CI) -> ACTIVAR CUENTA
// ============================================================

export async function confirmarRegistroCiudadano({
  id_solicitud,
  archivoBiometrico,
} = {}) {
  const idSolicitudLimpio = String(id_solicitud || "").trim();

  if (!REGEX_UUID.test(idSolicitudLimpio)) {
    throw crearErrorServicio("La solicitud de registro no es valida.", 400);
  }

  if (!archivoBiometrico?.buffer) {
    throw crearErrorServicio(
      "Debes capturar la fotografía sosteniendo tu Cédula de Identidad.",
      400
    );
  }

  let rutaAbsolutaGuardada = null;

  try {
    return await ejecutarTransaccion(async (client) => {
      const solicitud = await accesoRepository.obtenerSolicitudRegistroPendiente(
        idSolicitudLimpio,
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

      // 2. Guardar evidencia en almacenamiento local privado
      const carpetaEvidencias = path.resolve("uploads", "biometria");
      await fs.mkdir(carpetaEvidencias, { recursive: true });

      const extension =
        EXTENSIONES_BIOMETRIA[archivoBiometrico.mimetype] || ".jpg";
      const nombreArchivo = `${solicitud.numero_documento}_${Date.now()}_${resultadoBiometria.hashSha256.slice(0, 12)}${extension}`;
      const rutaRelativa = path.join("uploads", "biometria", nombreArchivo);
      const rutaAbsoluta = path.resolve(rutaRelativa);

      await fs.writeFile(rutaAbsoluta, archivoBiometrico.buffer);
      rutaAbsolutaGuardada = rutaAbsoluta;

      // 3. Consumir solicitud y crear cuenta ciudadana
      await accesoRepository.marcarSolicitudConsumida(
        idSolicitudLimpio,
        client
      );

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
  } catch (error) {
    if (rutaAbsolutaGuardada) {
      await fs.unlink(rutaAbsolutaGuardada).catch(() => {});
    }
    throw error;
  }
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
  if (typeof contrasena !== "string" || contrasena.length === 0) {
    throw crearErrorServicio("La contrasena es obligatoria.");
  }

  return contrasena;
}

function validarIdPositivo(valor, nombreCampo) {
  if (typeof valor !== "string" && typeof valor !== "number") {
    throw crearErrorServicio(
      `${nombreCampo} debe ser un identificador valido.`
    );
  }

  if (typeof valor === "string" && valor.trim() === "") {
    throw crearErrorServicio(`${nombreCampo} es obligatorio.`);
  }

  const id = Number(valor);

  if (!Number.isSafeInteger(id) || id <= 0) {
    throw crearErrorServicio(`${nombreCampo} debe ser un entero positivo.`);
  }

  return id;
}

function generarTokenSesion() {
  return randomBytes(32).toString("base64url");
}

function calcularHashToken(token) {
  if (typeof token !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(token)) {
    return null;
  }

  return createHash("sha256").update(token, "utf8").digest("hex");
}

// ============================================================
// 1. INICIO DE SESION
// ============================================================

export async function iniciarSesion(datos = {}) {
  if (datos === null || typeof datos !== "object" || Array.isArray(datos)) {
    throw crearErrorServicio("Los datos de inicio de sesion no son validos.");
  }

  const identificador = validarIdentificador(datos.identificador);
  const contrasena = validarContrasena(datos.contrasena);

  const usuario =
    await accesoRepository.buscarUsuarioPorIdentificador(identificador);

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

  const tokenSesion = generarTokenSesion();
  const tokenHash = calcularHashToken(tokenSesion);

  const fechaExpiracion = new Date(
    Date.now() + DURACION_SESION_MINUTOS * 60 * 1000
  );

  return ejecutarTransaccion(async (client) => {
    const sesion = await accesoRepository.crearSesion(
      {
        idUsuario: usuario.id_usuario,
        tokenHash,
        fechaExpiracion,
      },
      client
    );

    await establecerContextoSesion(client, tokenHash);

    const contextos = await accesoRepository.obtenerContextosDisponibles(
      usuario.id_usuario,
      client
    );

    if (!Array.isArray(contextos) || contextos.length === 0) {
      throw crearErrorServicio(
        "La cuenta no tiene asignaciones de acceso activas.",
        403
      );
    }

    return {
      tokenSesion,
      usuario: {
        id_usuario: usuario.id_usuario,
        nombre_usuario: usuario.nombre_usuario,
        correo: usuario.correo,
        tiene_perfil_ciudadano: usuario.tiene_perfil_ciudadano,
        tiene_perfil_funcionario: usuario.tiene_perfil_funcionario,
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
  await establecerContextoSesion(client, tokenHash);

  const sesion = await accesoRepository.buscarSesionValida(
    tokenHash,
    INACTIVIDAD_MAXIMA_SEGUNDOS,
    client
  );

  if (!sesion) {
    return null;
  }

  const actividad = await accesoRepository.actualizarActividad(
    sesion.id_sesion,
    sesion.id_usuario,
    INACTIVIDAD_MAXIMA_SEGUNDOS,
    client
  );

  if (!actividad) {
    return null;
  }

  let permisos = [];

  if (sesion.id_usuario_rol_activo !== null) {
    permisos = await accesoRepository.obtenerPermisosContexto(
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

export async function seleccionarContexto(tokenSesion, idUsuarioRol) {
  const idRolUsuario = validarIdPositivo(
    idUsuarioRol,
    "El ID de asignacion de rol"
  );

  const tokenHash = calcularHashToken(tokenSesion);

  if (!tokenHash) {
    throw crearErrorServicio("La sesion no es valida o ha expirado.", 401);
  }

  return ejecutarTransaccion(async (client) => {
    const sesion = await validarSesionConCliente(tokenHash, client);

    if (!sesion) {
      throw crearErrorServicio("La sesion no es valida o ha expirado.", 401);
    }

    const seleccion = await accesoRepository.seleccionarContexto(
      sesion.id_sesion,
      sesion.id_usuario,
      idRolUsuario,
      client
    );

    if (!seleccion) {
      throw crearErrorServicio("El contexto solicitado no esta autorizado.", 403);
    }

    const contextos = await accesoRepository.obtenerContextosDisponibles(
      sesion.id_usuario,
      client
    );

    const contextoActivo = contextos.find(
      (contexto) => Number(contexto.id_usuario_rol) === idRolUsuario
    );

    if (!contextoActivo) {
      throw crearErrorServicio(
        "El contexto seleccionado ya no esta disponible.",
        403
      );
    }

    const permisos = await accesoRepository.obtenerPermisosContexto(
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
        id_usuario_rol_activo: seleccion.id_usuario_rol_activo,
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

    const sesion = await accesoRepository.buscarSesionValida(
      tokenHash,
      INACTIVIDAD_MAXIMA_SEGUNDOS,
      client
    );

    if (!sesion) {
      return false;
    }

    const revocacion = await accesoRepository.revocarSesion(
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
    throw crearErrorServicio("La sesion no es valida o ha expirado.", 401);
  }

  return ejecutarTransaccion(async (client) => {
    await establecerContextoSesion(client, tokenHash);

    const sesion = await accesoRepository.buscarSesionValida(
      tokenHash,
      INACTIVIDAD_MAXIMA_SEGUNDOS,
      client
    );

    if (!sesion) {
      throw crearErrorServicio("La sesion no es valida o ha expirado.", 401);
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

export async function ejecutarConSesionValida(
  tokenSesion,
  operacion,
  { exigirContextoActivo = true } = {}
) {
  if (typeof operacion !== "function") {
    throw new TypeError("La operacion transaccional debe ser una funcion.");
  }

  if (typeof exigirContextoActivo !== "boolean") {
    throw new TypeError(
      "La configuracion del contexto activo no es valida."
    );
  }

  const tokenHash = calcularHashToken(tokenSesion);

  if (!tokenHash) {
    throw crearErrorServicio("La sesion no es valida o ha expirado.", 401);
  }

  return ejecutarTransaccion(async (client) => {
    const sesion = await validarSesionConCliente(tokenHash, client);

    if (!sesion) {
      throw crearErrorServicio("La sesion no es valida o ha expirado.", 401);
    }

    if (
      exigirContextoActivo &&
      (sesion.id_usuario_rol_activo == null || !sesion.contexto_activo)
    ) {
      throw crearErrorServicio(
        "Debes seleccionar un contexto de acceso.",
        403
      );
    }

    return operacion(client, sesion);
  });
}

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
    throw crearErrorServicio(
      validacionCd.mensaje,
      validacionCd.statusCode || 401
    );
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

  const celularDestino = ciudadanoExistente?.celular || validacionCd.celular;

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
  const idDesafioValido = validarIdPositivo(
    id_desafio,
    "El identificador del desafio"
  );

  if (!/^\d{6}$/.test(String(codigo_otp || "").trim())) {
    throw crearErrorServicio("El PIN de verificacion no es valido.", 400);
  }

  const otpHashIngresado = hashSha256(String(codigo_otp).trim());
  const claveHashJit = await bcrypt.hash(randomBytes(24).toString("hex"), 10);

  return ejecutarTransaccion(async (client) => {
    const desafio = await accesoRepository.obtenerDesafioAutenticacion(
      idDesafioValido,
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
        idDesafioValido,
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

    await accesoRepository.marcarDesafioConsumido(idDesafioValido, client);

    let idUsuario = desafio.id_usuario;
    let idCiudadano = desafio.id_ciudadano;
    let nombreUsuario = desafio.nombre_usuario;
    let correo = desafio.correo;
    let registroJitCreado = false;

    const fechaNacReal = formatearFechaSoloDia(desafio.fecha_nacimiento);
    const nombreCompleto = `${desafio.nombres} ${desafio.apellidos}`.trim();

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
        ? `${nombreUsuarioJit}.${Date.now().toString(36)}@ciudadaniadigital.gob.bo`
        : correoBase;

      const celularJit = disp.celular_existe ? null : desafio.celular_destino;

      const alta = await accesoRepository.registrarCuentaCiudadana(
        {
          nombreUsuario: nombreUsuarioJit,
          correo: correoJit,
          celular: celularJit,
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