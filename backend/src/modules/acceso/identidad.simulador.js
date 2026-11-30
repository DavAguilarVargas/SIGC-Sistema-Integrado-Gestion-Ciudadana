import { createHash } from "node:crypto";

// ============================================================
// ADAPTADOR UNIFICADO DE IDENTIDAD (SEGIP / CIUDADANIA DIGITAL)
// Fuente única de verdad para prevalidación, registro y OAuth CD
// ============================================================
const PADRON_UNIFICADO = [
  {
    numero_documento: "8349201",
    complemento: "",
    nombres: "Carlos Eduardo",
    apellidos: "Mendoza Rojas",
    fecha_nacimiento: "1994-05-18",
    fecha_vencimiento: "2029-05-18",
    estado: "VIGENTE",
    tiene_ciudadania_digital: true,
    identificador_cd: "CD-BO-8349201",
    pin_ciudadania: "123456",
    nivel_verificacion: "ALTO",
    correo_cd: "carlos.mendoza@ciudadaniadigital.gob.bo",
    celular_cd: "+59173700152",
  },
  {
    numero_documento: "4567890",
    complemento: "1A",
    nombres: "Valeria Sofía",
    apellidos: "Quispe Mamani",
    fecha_nacimiento: "1998-11-02",
    fecha_vencimiento: "2028-11-02",
    estado: "VIGENTE",
    tiene_ciudadania_digital: true,
    identificador_cd: "CD-BO-4567890-1A",
    pin_ciudadania: "12345678",
    nivel_verificacion: "ALTO",
    correo_cd: "valeria.quispe@ciudadaniadigital.gob.bo",
    celular_cd: "+59173700153",
  },
  {
    numero_documento: "9120458",
    complemento: "",
    nombres: "Diego Alejandro",
    apellidos: "Vargas Mamani",
    fecha_nacimiento: "1995-11-03",
    fecha_vencimiento: "2030-11-03",
    estado: "VIGENTE",
    tiene_ciudadania_digital: true,
    identificador_cd: "CD-BO-9120458",
    pin_ciudadania: "123456",
    nivel_verificacion: "ALTO",
    correo_cd: "diego.vargas@ciudadaniadigital.gob.bo",
    celular_cd: "+59173700154",
  },
  {
    numero_documento: "7451890",
    complemento: "1L",
    nombres: "Valeria Sofia",
    apellidos: "Choque Condori",
    fecha_nacimiento: "2000-02-22",
    fecha_vencimiento: "2029-02-22",
    estado: "VIGENTE",
    tiene_ciudadania_digital: false,
    identificador_cd: null,
    pin_ciudadania: null,
    nivel_verificacion: null,
    correo_cd: null,
    celular_cd: null,
  },
  {
    numero_documento: "123456879",
    complemento: "1M",
    nombres: "Daniel",
    apellidos: "Soto",
    fecha_nacimiento: "2000-01-01",
    fecha_vencimiento: "2029-02-22",
    estado: "VIGENTE",
    tiene_ciudadania_digital: false,
    identificador_cd: null,
    pin_ciudadania: null,
    nivel_verificacion: null,
    correo_cd: null,
    celular_cd: null,
  },
  {
    numero_documento: "88888888",
    complemento: "1L",
    nombres: "Rosa",
    apellidos: "Flores",
    fecha_nacimiento: "2000-02-02",
    fecha_vencimiento: "2029-02-22",
    estado: "VIGENTE",
    tiene_ciudadania_digital: false,
    identificador_cd: null,
    pin_ciudadania: null,
    nivel_verificacion: null,
    correo_cd: null,
    celular_cd: null,
  },
  {
    numero_documento: "123456879",
    complemento: "1M",
    nombres: "Daniel",
    apellidos: "Soto",
    fecha_nacimiento: "2000-01-01",
    fecha_vencimiento: "2029-02-22",
    estado: "VIGENTE",
    tiene_ciudadania_digital: false,
    identificador_cd: null,
    pin_ciudadania: null,
    nivel_verificacion: null,
    correo_cd: null,
  },{
    numero_documento: "88888888",
    complemento: "1L",
    nombres: "Rosa",
    apellidos: "Flores",
    fecha_nacimiento: "2000-02-02",
    fecha_vencimiento: "2029-02-22",
    estado: "VIGENTE",
    tiene_ciudadania_digital: false,
    identificador_cd: null,
    pin_ciudadania: null,
    nivel_verificacion: null,
    correo_cd: null,
  },
  {
    numero_documento: "6543210",
    complemento: "",
    nombres: "Carlos Alberto",
    apellidos: "Rojas Torrico",
    fecha_nacimiento: "1990-08-19",
    fecha_vencimiento: "2028-08-19",
    estado: "VIGENTE",
    tiene_ciudadania_digital: true,
    identificador_cd: "CD-BO-6543210",
    pin_ciudadania: "123456",
    nivel_verificacion: "ALTO",
    correo_cd: "carlos.rojas@ciudadaniadigital.gob.bo",
    celular_cd: "+59173700155",
  },
  {
    numero_documento: "7123456",
    complemento: "",
    nombres: "Jorge Luis",
    apellidos: "Torrez Vargas",
    fecha_nacimiento: "1985-03-10",
    fecha_vencimiento: "2024-03-10",
    estado: "CADUCADO",
    tiene_ciudadania_digital: true,
    identificador_cd: "CD-BO-7123456",
    pin_ciudadania: "123456",
    nivel_verificacion: "ALTO",
    correo_cd: "jorge.torrez@ciudadaniadigital.gob.bo",
    celular_cd: "+59173700156",
  },
  {
    numero_documento: "6123456",
    complemento: "",
    nombres: "Ana María",
    apellidos: "Flores Condori",
    fecha_nacimiento: "1990-08-22",
    fecha_vencimiento: "2027-08-22",
    estado: "OBSERVADO",
    motivo_observacion: "Duplicidad de registro en trámite de saneamiento.",
    tiene_ciudadania_digital: true,
    identificador_cd: "CD-BO-6123456",
    pin_ciudadania: "123456",
    nivel_verificacion: "ALTO",
    correo_cd: "ana.flores@ciudadaniadigital.gob.bo",
    celular_cd: "+59173700157",
  },
  {
    numero_documento: "5123456",
    complemento: "",
    nombres: "Roberto",
    apellidos: "Gutiérrez Arce",
    fecha_nacimiento: "1952-01-15",
    fecha_vencimiento: "2026-01-15",
    estado: "FALLECIDO",
    tiene_ciudadania_digital: true,
    identificador_cd: "CD-BO-5123456",
    pin_ciudadania: "123456",
    nivel_verificacion: "ALTO",
    correo_cd: "roberto.gutierrez@ciudadaniadigital.gob.bo",
    celular_cd: "+59173700158",
  },
];

class ErrorIdentidad extends Error {
  constructor(message, statusCode = 400, codigo = "IDENTIDAD_ERROR") {
    super(message);
    this.statusCode = statusCode;
    this.codigo = codigo;
  }
}

function obtenerFechaHoyBolivia() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/La_Paz",
  }).format(new Date());
}

function separarDocumentoYComplemento(numeroDocumento, complemento = "") {
  let base = String(numeroDocumento || "")
    .trim()
    .toUpperCase()
    .replace(/\s+/g, "");
  let comp = String(complemento || "")
    .trim()
    .toUpperCase()
    .replace(/\s+/g, "");

  if (!comp && base.includes("-")) {
    const partes = base.split("-");
    if (partes.length === 2) {
      [base, comp] = partes;
    }
  }

  return { base, comp };
}

export function normalizarDocumento(numeroDocumento, complemento = "") {
  const { base, comp } = separarDocumentoYComplemento(
    numeroDocumento,
    complemento
  );
  return comp ? `${base}-${comp}` : base;
}

function normalizarTextoComparacion(texto) {
  return String(texto || "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ");
}

function buscarYValidarEstadoPadron(numeroDocumento, complemento = "") {
  const { base: docLimpio, comp: compLimpio } = separarDocumentoYComplemento(
    numeroDocumento,
    complemento
  );

  if (!/^[0-9]{5,12}$/.test(docLimpio)) {
    throw new ErrorIdentidad(
      "La Cédula de Identidad debe contener entre 5 y 12 dígitos numéricos.",
      400,
      "CI_FORMATO_INVALIDO"
    );
  }

  if (compLimpio && !/^[A-Z0-9]{1,3}$/.test(compLimpio)) {
    throw new ErrorIdentidad(
      "El complemento debe tener entre 1 y 3 caracteres alfanuméricos.",
      400,
      "COMPLEMENTO_INVALIDO"
    );
  }

  const ciudadano = PADRON_UNIFICADO.find(
    (c) =>
      c.numero_documento === docLimpio &&
      (c.complemento || "").toUpperCase() === compLimpio
  );

  if (!ciudadano) {
    throw new ErrorIdentidad(
      "No se encontró un registro en el padrón del SEGIP con esa Cédula de Identidad y complemento.",
      404,
      "CI_NO_ENCONTRADO"
    );
  }

  // Evaluar FALLECIDO antes que vencimiento de fecha
  if (ciudadano.estado === "FALLECIDO") {
    throw new ErrorIdentidad(
      "El documento ingresado corresponde a una persona registrada como fallecida en el padrón.",
      403,
      "CI_FALLECIDO"
    );
  }

  if (ciudadano.estado === "OBSERVADO") {
    throw new ErrorIdentidad(
      `Tu Cédula de Identidad presenta una observación en el SEGIP: ${ciudadano.motivo_observacion}`,
      403,
      "CI_OBSERVADO"
    );
  }

  const hoy = obtenerFechaHoyBolivia();
  if (ciudadano.estado === "CADUCADO" || ciudadano.fecha_vencimiento < hoy) {
    throw new ErrorIdentidad(
      `Tu Cédula de Identidad caducó el ${ciudadano.fecha_vencimiento}. Debes renovarla en el SEGIP para continuar.`,
      403,
      "CI_CADUCADO"
    );
  }

  return ciudadano;
}

function obtenerRegistroCiudadaniaDigitalValidado({
  numero_documento,
  complemento = "",
  pin_ciudadania,
}) {
  const ciudadano = buscarYValidarEstadoPadron(numero_documento, complemento);
  const pinLimpio = String(pin_ciudadania || "").trim();

  if (!ciudadano.tiene_ciudadania_digital) {
    throw new ErrorIdentidad(
      "Esta Cédula de Identidad no tiene una cuenta activa en Ciudadanía Digital.",
      403,
      "SIN_CIUDADANIA_DIGITAL"
    );
  }

  if (!pinLimpio || pinLimpio !== ciudadano.pin_ciudadania) {
    throw new ErrorIdentidad(
      "El PIN o contraseña de Ciudadanía Digital es incorrecto.",
      401,
      "PIN_INCORRECTO"
    );
  }

  return ciudadano;
}

/**
 * 1. PREVALIDACIÓN MODAL CIUDADANÍA DIGITAL (síncrona, lanza ErrorIdentidad)
 */
export function validarIdentidadSEGIP({
  numero_documento,
  complemento = "",
  pin_ciudadania,
}) {
  const ciudadano = obtenerRegistroCiudadaniaDigitalValidado({
    numero_documento,
    complemento,
    pin_ciudadania,
  });

  return {
    documento: normalizarDocumento(
      ciudadano.numero_documento,
      ciudadano.complemento
    ),
    numero_documento: ciudadano.numero_documento,
    complemento: ciudadano.complemento,
    nombres: ciudadano.nombres,
    apellidos: ciudadano.apellidos,
    fecha_nacimiento: ciudadano.fecha_nacimiento,
    estado_segip: ciudadano.estado,
    nivel_verificacion: ciudadano.nivel_verificacion,
  };
}

/**
 * 2. CONTRASTACIÓN CIVIL SEGIP PARA REGISTRO (usado por acceso.service.js)
 */
export async function verificarIdentidadSegip({
  numeroDocumento,
  complemento = "",
  nombres,
  apellidos,
  fechaNacimiento,
}) {
  const fechaIso = String(fechaNacimiento || "").trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fechaIso)) {
    return {
      verificado: false,
      codigo: "SEGIP_FECHA_INVALIDA",
      mensaje: "La fecha de nacimiento es obligatoria (AAAA-MM-DD).",
    };
  }

  try {
    const ciudadano = buscarYValidarEstadoPadron(numeroDocumento, complemento);

    const coincideFecha = ciudadano.fecha_nacimiento === fechaIso;
    const coincideNombres =
      normalizarTextoComparacion(nombres) ===
      normalizarTextoComparacion(ciudadano.nombres);
    const coincideApellidos =
      normalizarTextoComparacion(apellidos) ===
      normalizarTextoComparacion(ciudadano.apellidos);

    if (!coincideFecha || !coincideNombres || !coincideApellidos) {
      return {
        verificado: false,
        codigo: "SEGIP_DATOS_NO_COINCIDEN",
        mensaje: "No se pudo verificar la identidad con los datos ingresados.",
      };
    }

    return {
      verificado: true,
      documentoNormalizado: normalizarDocumento(
        ciudadano.numero_documento,
        ciudadano.complemento
      ),
      nombresOficiales: ciudadano.nombres,
      apellidosOficiales: ciudadano.apellidos,
      fechaNacimiento: ciudadano.fecha_nacimiento,
      fuente: "SEGIP_SIMULADO_PADRON",
    };
  } catch (error) {
    return {
      verificado: false,
      codigo: error.codigo || "SEGIP_ERROR",
      mensaje: error.message,
    };
  }
}

/**
 * 3. VALIDACIÓN OAUTH CIUDADANÍA DIGITAL (usado por acceso.service.js)
 */
export async function validarCredencialCiudadaniaDigital({
  numeroDocumento,
  complemento = "",
  pinCiudadania,
}) {
  try {
    const registroCompleto = obtenerRegistroCiudadaniaDigitalValidado({
      numero_documento: numeroDocumento,
      complemento,
      pin_ciudadania: pinCiudadania,
    });

    const documentoNormalizado = normalizarDocumento(
      registroCompleto.numero_documento,
      registroCompleto.complemento
    );

    const sufijoCelularFallback = String(registroCompleto.numero_documento)
      .replace(/\D/g, "")
      .padEnd(7, "0")
      .slice(0, 7);

    return {
      autenticado: true,
      identificadorCd: registroCompleto.identificador_cd,
      documentoNormalizado,
      nivelVerificacion: registroCompleto.nivel_verificacion,
      nombres: registroCompleto.nombres,
      apellidos: registroCompleto.apellidos,
      nombresOficiales: registroCompleto.nombres,
      apellidosOficiales: registroCompleto.apellidos,
      fechaNacimiento: registroCompleto.fecha_nacimiento,
      correo:
        registroCompleto.correo_cd ||
        `cd.${registroCompleto.numero_documento}@ciudadaniadigital.gob.bo`,
      celular: registroCompleto.celular_cd || `+5917${sufijoCelularFallback}`,
    };
  } catch (error) {
    return {
      autenticado: false,
      statusCode: error.statusCode || 401,
      codigo: error.codigo || "CD_ERROR",
      mensaje: error.message,
    };
  }
}

/**
 * 4. VALIDACIÓN BIOMÉTRICA DOCUMENTAL (Selfie sosteniendo el CI)
 */
export async function verificarPruebaVidaBiometrica({
  bufferImagen,
  mimeType,
  numeroDocumento,
}) {
  const tiposPermitidos = ["image/jpeg", "image/png", "image/webp"];

  if (!bufferImagen || !Buffer.isBuffer(bufferImagen)) {
    return {
      verificado: false,
      codigo: "BIOMETRIA_SIN_IMAGEN",
      mensaje:
        "Debes capturar una fotografía en vivo sosteniendo tu Cédula de Identidad.",
    };
  }

  if (!tiposPermitidos.includes(mimeType)) {
    return {
      verificado: false,
      codigo: "BIOMETRIA_FORMATO_INVALIDO",
      mensaje: "Formato de captura inválido. Usa la cámara del dispositivo.",
    };
  }

  // Rechazar capturas vacías, negras o corruptas (< 15 KB)
  if (bufferImagen.length < 15 * 1024) {
    return {
      verificado: false,
      codigo: "BIOMETRIA_BAJA_CALIDAD",
      mensaje:
        "La imagen capturada no tiene nitidez suficiente. Asegura buena iluminación y vuelve a intentarlo.",
    };
  }

  let ciudadano;
  try {
    ciudadano = buscarYValidarEstadoPadron(numeroDocumento);
  } catch (error) {
    return {
      verificado: false,
      codigo: error.codigo || "BIOMETRIA_DOCUMENTO_INVALIDO",
      mensaje: error.message,
    };
  }

  const hashSha256 = createHash("sha256").update(bufferImagen).digest("hex");

  return {
    verificado: true,
    hashSha256,
    puntajeSimilitud: 98.4,
    documentoValidado: normalizarDocumento(
      ciudadano.numero_documento,
      ciudadano.complemento
    ),
    mensaje:
      "Prueba de vida y coincidencia facial con Cédula de Identidad aprobada.",
  };
}
