import * as bandejaRepository from "./bandeja.repository.js";

const ESTADOS_VALIDOS = [
  "REGISTRADA",
  "EN_REVISION",
  "OBSERVADA",
  "EN_CORRECCION",
  "APROBADA",
  "PENDIENTE_PAGO",
  "EN_EMISION",
  "RECHAZADA",
  "FINALIZADA",
  "CANCELADA",
];

const LIMITE_POR_DEFECTO = 20;
const LIMITE_MAXIMO = 50;

function crearErrorValidacion(mensaje, statusCode = 400) {
  const error = new Error(mensaje);
  error.statusCode = statusCode;
  return error;
}

function tienePermiso(permisos, nombre) {
  return (
    Array.isArray(permisos) &&
    permisos.some((permiso) => permiso.nombre === nombre)
  );
}

// Decidir el alcance de consulta segun los permisos del contexto activo.
// Se usa el alcance mas amplio que el contexto tenga autorizado.
function decidirAlcance(auth) {
  const permisos = auth.permisos;

  if (tienePermiso(permisos, "SOLICITUD_INSTITUCION_CONSULTAR")) {
    return "INSTITUCION";
  }

  const idUnidad = auth.contexto_activo?.id_unidad ?? null;

  if (tienePermiso(permisos, "SOLICITUD_UNIDAD_CONSULTAR") && idUnidad) {
    return "UNIDAD";
  }

  // Sin unidad en el contexto, la vista por unidad no aplica:
  // se limita a lo asignado al propio funcionario.
  if (
    tienePermiso(permisos, "SOLICITUD_ASIGNADA_CONSULTAR") ||
    tienePermiso(permisos, "SOLICITUD_UNIDAD_CONSULTAR")
  ) {
    return "ASIGNADA";
  }

  throw crearErrorValidacion(
    "No tienes permiso para consultar solicitudes.",
    403
  );
}

function normalizarEntero(valor, porDefecto, minimo, maximo, nombre) {
  if (valor === undefined || valor === null || valor === "") {
    return porDefecto;
  }

  const numero = Number(valor);

  if (!Number.isSafeInteger(numero) || numero < minimo || numero > maximo) {
    throw crearErrorValidacion(
      `${nombre} debe ser un entero entre ${minimo} y ${maximo}.`
    );
  }

  return numero;
}

export async function listarSolicitudes(auth, filtros = {}) {
  const alcance = decidirAlcance(auth);

  let estado = null;

  if (filtros.estado !== undefined && filtros.estado !== "") {
    if (!ESTADOS_VALIDOS.includes(filtros.estado)) {
      throw crearErrorValidacion("El estado indicado no es valido.");
    }
    estado = filtros.estado;
  }

  const soloVencidas = filtros.vencidas === "true";

  const limite = normalizarEntero(
    filtros.limite,
    LIMITE_POR_DEFECTO,
    1,
    LIMITE_MAXIMO,
    "El limite"
  );

  const desplazamiento = normalizarEntero(
    filtros.desplazamiento,
    0,
    0,
    1_000_000,
    "El desplazamiento"
  );

  const contexto = auth.contexto_activo;

  const resultado = await bandejaRepository.listarSolicitudes({
    alcance,
    idUsuario: auth.id_usuario,
    idInstitucion: contexto?.id_institucion ?? null,
    idUnidad: contexto?.id_unidad ?? null,
    estado,
    soloVencidas,
    limite,
    desplazamiento,
  });

  return {
    alcance,
    ...resultado,
    limite,
    desplazamiento,
  };
}
