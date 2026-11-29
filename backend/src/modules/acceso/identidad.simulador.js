// ============================================================
// ADAPTADOR DE IDENTIDAD EXTERNA (SEGIP / CIUDADANIA DIGITAL)
// RNF-13: Simulador academico desacoplado de la logica central
// ============================================================

const PADRON_SEGIP_SIMULADO = new Map([
  [
    "8349201",
    {
      numero_documento: "8349201",
      complemento: "",
      nombres: "Camila Fernanda",
      apellidos: "Mendoza Quispe",
      fecha_nacimiento: "1998-05-14",
      estado_registro: "VIGENTE",
    },
  ],
  [
    "9120458",
    {
      numero_documento: "9120458",
      complemento: "",
      nombres: "Diego Alejandro",
      apellidos: "Vargas Mamani",
      fecha_nacimiento: "1995-11-03",
      estado_registro: "VIGENTE",
    },
  ],
  [
    "7451890",
    {
      numero_documento: "7451890",
      complemento: "1L",
      nombres: "Valeria Sofia",
      apellidos: "Choque Condori",
      fecha_nacimiento: "2000-02-22",
      estado_registro: "VIGENTE",
    },
  ],
  [
    "6543210",
    {
      numero_documento: "6543210",
      complemento: "",
      nombres: "Carlos Alberto",
      apellidos: "Rojas Torrico",
      fecha_nacimiento: "1990-08-19",
      estado_registro: "VIGENTE",
    },
  ],
]);

// Cuentas preautorizadas en el simulador de Ciudadania Digital (AGETIC)
const CUENTAS_CIUDADANIA_DIGITAL_SIMULADAS = new Map([
  [
    "8349201",
    {
      identificador_cd: "CD-BO-8349201",
      numero_documento: "8349201",
      nivel_verificacion: "ALTO",
      pin_demo: "123456",
    },
  ],
  [
    "9120458",
    {
      identificador_cd: "CD-BO-9120458",
      numero_documento: "9120458",
      nivel_verificacion: "ALTO",
      pin_demo: "123456",
    },
  ],
  [
    "0000000",
    {
      identificador_cd: "CD-BO-0000000",
      numero_documento: "0000000",
      nivel_verificacion: "ALTO",
      pin_demo: "123456",
    },
  ],
]);

export function normalizarDocumento(numeroDocumento, complemento = "") {
  const base = String(numeroDocumento || "")
    .trim()
    .toUpperCase()
    .replace(/\s+/g, "");
  const comp = String(complemento || "")
    .trim()
    .toUpperCase()
    .replace(/\s+/g, "");

  return comp ? `${base}-${comp}` : base;
}

/**
 * CU-02 / RN-03 / CP-01 / CP-02:
 * Contrastacion de identidad contra el servicio simulado SEGIP.
 */
export async function verificarIdentidadSegip({
  numeroDocumento,
  complemento = "",
  nombres,
  apellidos,
  fechaNacimiento,
}) {
  const baseDoc = String(numeroDocumento || "").trim().toUpperCase();
  const compDoc = String(complemento || "").trim().toUpperCase();

  if (!/^[0-9]{5,12}$/.test(baseDoc)) {
    return {
      verificado: false,
      codigo: "SEGIP_FORMATO_INVALIDO",
      mensaje:
        "SEGIP: El numero de Cedula de Identidad debe contener entre 5 y 12 digitos.",
    };
  }

  if (compDoc && !/^[A-Z0-9]{1,3}$/.test(compDoc)) {
    return {
      verificado: false,
      codigo: "SEGIP_COMPLEMENTO_INVALIDO",
      mensaje: "SEGIP: El complemento del documento no tiene un formato valido.",
    };
  }

  const fechaIso = String(fechaNacimiento || "").trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fechaIso)) {
    return {
      verificado: false,
      codigo: "SEGIP_FECHA_INVALIDA",
      mensaje: "SEGIP: La fecha de nacimiento es obligatoria (AAAA-MM-DD).",
    };
  }

  const registroPadron = PADRON_SEGIP_SIMULADO.get(baseDoc);

  if (registroPadron) {
    const coincideComplemento =
      (registroPadron.complemento || "") === compDoc;
    const coincideFecha = registroPadron.fecha_nacimiento === fechaIso;

    if (!coincideComplemento || !coincideFecha) {
      return {
        verificado: false,
        codigo: "SEGIP_DATOS_NO_COINCIDEN",
        mensaje:
          "SEGIP: Los datos ingresados (complemento o fecha de nacimiento) no coinciden con el registro civil.",
      };
    }

    return {
      verificado: true,
      documentoNormalizado: normalizarDocumento(baseDoc, compDoc),
      nombresOficiales: registroPadron.nombres,
      apellidosOficiales: registroPadron.apellidos,
      fechaNacimiento: registroPadron.fecha_nacimiento,
      fuente: "SEGIP_SIMULADO_PADRON",
    };
  }

  // Modo academico: admite otros CI validos de 6 a 10 digitos para pruebas libres,
  // excepto el CI reservado "9999999" o "0000000" usado para simular rechazo CP-02.
  if (baseDoc === "9999999" || baseDoc === "0000000") {
    return {
      verificado: false,
      codigo: "SEGIP_NO_ENCONTRADO",
      mensaje:
        "SEGIP: No se encontro un registro civil vigente para la Cedula de Identidad ingresada.",
    };
  }

  const nombresLimpios = String(nombres || "").trim();
  const apellidosLimpios = String(apellidos || "").trim();

  if (nombresLimpios.length < 2 || apellidosLimpios.length < 2) {
    return {
      verificado: false,
      codigo: "SEGIP_NOMBRES_INCOMPLETOS",
      mensaje:
        "SEGIP: Nombres y apellidos son obligatorios para contrastar la identidad.",
    };
  }

  return {
    verificado: true,
    documentoNormalizado: normalizarDocumento(baseDoc, compDoc),
    nombresOficiales: nombresLimpios,
    apellidosOficiales: apellidosLimpios,
    fechaNacimiento: fechaIso,
    fuente: "SEGIP_SIMULADO_VERIFICADO",
  };
}

/**
 * CU-04 / RN-03 / CP-04 / CP-05:
 * Validacion de token/credencial simulada de Ciudadania Digital (AGETIC).
 */
export async function validarCredencialCiudadaniaDigital({
  numeroDocumento,
  complemento = "",
  pinCiudadania = "123456",
}) {
  const baseDoc = String(numeroDocumento || "").trim().toUpperCase();
  const compDoc = String(complemento || "").trim().toUpperCase();

  if (!/^[0-9]{5,12}$/.test(baseDoc)) {
    return {
      autenticado: false,
      mensaje:
        "Ciudadania Digital: Ingresa una Cedula de Identidad valida.",
    };
  }

  const registroCd = CUENTAS_CIUDADANIA_DIGITAL_SIMULADAS.get(baseDoc);

  // Si esta en el padron CD, verificar PIN (por defecto 123456 en entorno demo)
  if (registroCd) {
    if (String(pinCiudadania || "").trim() !== registroCd.pin_demo) {
      return {
        autenticado: false,
        mensaje:
          "Ciudadania Digital: PIN o factor de verificacion incorrecto (usa 123456 en modo demo).",
      };
    }

    return {
      autenticado: true,
      identificadorCd: registroCd.identificador_cd,
      documentoNormalizado: normalizarDocumento(baseDoc, compDoc),
      nivelVerificacion: registroCd.nivel_verificacion,
    };
  }

  // En modo demo, cualquier CI valido con PIN "123456" supera la autenticacion
  // externa de Ciudadania Digital para luego pasar a homologacion en SIGC.
  if (String(pinCiudadania || "").trim() !== "123456") {
    return {
      autenticado: false,
      mensaje:
        "Ciudadania Digital: PIN de verificacion incorrecto (en entorno de prueba utiliza 123456).",
    };
  }

  return {
    autenticado: true,
    identificadorCd: `CD-BO-${baseDoc}`,
    documentoNormalizado: normalizarDocumento(baseDoc, compDoc),
    nivelVerificacion: "ALTO",
  };
}