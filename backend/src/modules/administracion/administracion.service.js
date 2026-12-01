import bcrypt from "bcryptjs";
import * as adminRepository from "./administracion.repository.js";

const PERMISOS_ADMIN = [
  "INSTITUCION_ADMINISTRAR",
  "UNIDAD_ADMINISTRAR",
  "TRAMITE_ADMINISTRAR",
  "USUARIO_ADMINISTRAR",
  "ROL_ADMINISTRAR",
  "PERMISO_ADMINISTRAR",
  "USUARIO_ROL_ADMINISTRAR",
  "FUNCIONARIO_UNIDAD_ADMINISTRAR",
];

function crearError(mensaje, statusCode = 400) {
  const err = new Error(mensaje);
  err.statusCode = statusCode;
  return err;
}

function validarId(valor, etiqueta) {
  const n = Number(valor);
  if (!Number.isSafeInteger(n) || n <= 0) {
    throw crearError(`${etiqueta} debe ser un identificador valido.`, 400);
  }
  return n;
}

function tieneAlgunPermiso(permisos = [], requeridos = []) {
  if (!Array.isArray(permisos)) return false;
  const set = new Set(
    permisos.map((p) => (typeof p === "string" ? p : p?.nombre))
  );
  return requeridos.some((r) => set.has(r));
}

function verificarAccesoAdmin(auth, permisosEspecificos = PERMISOS_ADMIN) {
  const contexto = auth?.contexto_activo;
  const rol = String(contexto?.rol || "").toUpperCase();

  const autorizado =
    rol === "ADMINISTRADOR_SIGC" ||
    tieneAlgunPermiso(auth?.permisos, permisosEspecificos);

  if (!autorizado || !contexto) {
    throw crearError(
      "No tienes permisos administrativos para realizar esta operacion.",
      403
    );
  }

  const esGlobal =
    contexto.alcance === "GLOBAL" && contexto.id_institucion === null;

  return {
    esGlobal,
    idInstitucionScope: esGlobal ? null : contexto.id_institucion,
    idUsuarioActor: auth.id_usuario,
  };
}

// ============================================================
// INSTITUCIONES
// ============================================================

export async function listarInstituciones(auth) {
  const scope = verificarAccesoAdmin(auth);
  return adminRepository.listarInstituciones({
    idInstitucionScope: scope.idInstitucionScope,
  });
}

export async function crearInstitucion(auth, cuerpo = {}) {
  const scope = verificarAccesoAdmin(auth, ["INSTITUCION_ADMINISTRAR"]);
  if (!scope.esGlobal) {
    throw crearError(
      "Solo un administrador con alcance GLOBAL puede registrar nuevas instituciones.",
      403
    );
  }

  const nombre = String(cuerpo.nombre || "").trim();
  const sigla = String(cuerpo.sigla || "").trim().toUpperCase();
  const descripcion = String(cuerpo.descripcion || "").trim();

  if (nombre.length < 4) {
    throw crearError(
      "El nombre de la institucion debe tener al menos 4 caracteres.",
      400
    );
  }
  if (sigla.length < 2 || sigla.length > 30) {
    throw crearError(
      "La sigla de la institucion debe tener entre 2 y 30 caracteres.",
      400
    );
  }

  return adminRepository.crearInstitucion({
    nombre,
    sigla,
    descripcion,
    idUsuarioActor: scope.idUsuarioActor,
  });
}

export async function actualizarEstadoInstitucion(
  auth,
  idInstitucionParam,
  cuerpo = {}
) {
  const scope = verificarAccesoAdmin(auth, ["INSTITUCION_ADMINISTRAR"]);
  if (!scope.esGlobal) {
    throw crearError(
      "Solo un administrador con alcance GLOBAL puede cambiar el estado de instituciones.",
      403
    );
  }

  const idInstitucion = validarId(idInstitucionParam, "El ID de institucion");
  const estado = String(cuerpo.estado || "").trim().toUpperCase();
  if (!["ACTIVA", "INACTIVA"].includes(estado)) {
    throw crearError("El estado debe ser ACTIVA o INACTIVA.", 400);
  }

  return adminRepository.cambiarEstadoInstitucion({
    idInstitucion,
    estado,
    idUsuarioActor: scope.idUsuarioActor,
  });
}

// ============================================================
// UNIDADES ORGANIZATIVAS
// ============================================================

export async function listarUnidades(auth, query = {}) {
  const scope = verificarAccesoAdmin(auth);
  const idInstitucion =
    scope.idInstitucionScope !== null
      ? scope.idInstitucionScope
      : query.id_institucion
      ? validarId(query.id_institucion, "El ID de institucion")
      : null;

  return adminRepository.listarUnidades({ idInstitucion });
}

export async function crearUnidad(auth, cuerpo = {}) {
  const scope = verificarAccesoAdmin(auth, ["UNIDAD_ADMINISTRAR"]);
  const idInstitucion =
    scope.idInstitucionScope !== null
      ? scope.idInstitucionScope
      : validarId(cuerpo.id_institucion, "La institucion");

  const idUnidadPadre =
    cuerpo.id_unidad_padre !== undefined &&
    cuerpo.id_unidad_padre !== null &&
    String(cuerpo.id_unidad_padre).trim() !== ""
      ? validarId(cuerpo.id_unidad_padre, "La unidad padre")
      : null;

  const nombre = String(cuerpo.nombre || "").trim();
  const nivel = String(cuerpo.nivel || "").trim();
  const descripcion = String(cuerpo.descripcion || "").trim();

  if (nombre.length < 3) {
    throw crearError(
      "El nombre de la unidad organizativa debe tener al menos 3 caracteres.",
      400
    );
  }

  return adminRepository.crearUnidad({
    idInstitucion,
    idUnidadPadre,
    nombre,
    nivel,
    descripcion,
    idUsuarioActor: scope.idUsuarioActor,
  });
}

export async function actualizarEstadoUnidad(auth, idUnidadParam, cuerpo = {}) {
  const scope = verificarAccesoAdmin(auth, ["UNIDAD_ADMINISTRAR"]);
  const idUnidad = validarId(idUnidadParam, "El ID de unidad");
  const estado = String(cuerpo.estado || "").trim().toUpperCase();

  if (!["ACTIVA", "INACTIVA"].includes(estado)) {
    throw crearError("El estado debe ser ACTIVA o INACTIVA.", 400);
  }

  return adminRepository.cambiarEstadoUnidad({
    idUnidad,
    estado,
    idInstitucionScope: scope.idInstitucionScope,
    idUsuarioActor: scope.idUsuarioActor,
  });
}

// ============================================================
// CATALOGO DE TRAMITES
// ============================================================

export async function listarTramites(auth, query = {}) {
  const scope = verificarAccesoAdmin(auth);
  const idInstitucion =
    scope.idInstitucionScope !== null
      ? scope.idInstitucionScope
      : query.id_institucion
      ? validarId(query.id_institucion, "El ID de institucion")
      : null;

  return adminRepository.listarTramitesAdmin({ idInstitucion });
}

export async function crearTramite(auth, cuerpo = {}) {
  const scope = verificarAccesoAdmin(auth, ["TRAMITE_ADMINISTRAR"]);
  const idInstitucion =
    scope.idInstitucionScope !== null
      ? scope.idInstitucionScope
      : validarId(cuerpo.id_institucion, "La institucion");

  const nombre = String(cuerpo.nombre || "").trim();
  const descripcion = String(cuerpo.descripcion || "").trim();
  const canalesAtencion = String(cuerpo.canales_atencion || "").trim();

  if (nombre.length < 4) {
    throw crearError(
      "El nombre del tramite debe tener al menos 4 caracteres.",
      400
    );
  }

  const requierePago = Boolean(cuerpo.requiere_pago);
  const costo = requierePago ? Number(cuerpo.costo) : 0;

  if (requierePago && (!Number.isFinite(costo) || costo <= 0)) {
    throw crearError(
      "Si el tramite requiere pago, debes indicar un costo mayor a 0 Bs.",
      400
    );
  }

  let plazoDias = null;
  if (
    cuerpo.plazo_dias !== undefined &&
    cuerpo.plazo_dias !== null &&
    String(cuerpo.plazo_dias).trim() !== ""
  ) {
    plazoDias = Number(cuerpo.plazo_dias);
    if (!Number.isSafeInteger(plazoDias) || plazoDias <= 0) {
      throw crearError("El plazo en dias debe ser un entero mayor a 0.", 400);
    }
  }

  return adminRepository.crearTramite({
    idInstitucion,
    nombre,
    descripcion,
    requierePago,
    costo,
    plazoDias,
    canalesAtencion,
    idUsuarioActor: scope.idUsuarioActor,
  });
}

export async function actualizarEstadoTramite(
  auth,
  idTramiteParam,
  cuerpo = {}
) {
  const scope = verificarAccesoAdmin(auth, ["TRAMITE_ADMINISTRAR"]);
  const idTramite = validarId(idTramiteParam, "El ID de tramite");
  const estado = String(cuerpo.estado || "").trim().toUpperCase();

  if (!["ACTIVO", "INACTIVO"].includes(estado)) {
    throw crearError("El estado del tramite debe ser ACTIVO o INACTIVO.", 400);
  }

  return adminRepository.cambiarEstadoTramite({
    idTramite,
    estado,
    idInstitucionScope: scope.idInstitucionScope,
    idUsuarioActor: scope.idUsuarioActor,
  });
}

// ============================================================
// ROLES Y USUARIOS
// ============================================================

export async function listarRoles(auth) {
  verificarAccesoAdmin(auth);
  return adminRepository.listarRolesCatalogo();
}

export async function listarUsuarios(auth) {
  const scope = verificarAccesoAdmin(auth);
  return adminRepository.listarUsuariosAdmin({
    idInstitucionScope: scope.idInstitucionScope,
  });
}

export async function crearUsuario(auth, cuerpo = {}) {
  const scope = verificarAccesoAdmin(auth, [
    "USUARIO_ADMINISTRAR",
    "USUARIO_ROL_ADMINISTRAR",
  ]);

  const nombreUsuario = String(cuerpo.nombre_usuario || "").trim();
  const correo = String(cuerpo.correo || "").trim();
  const clave = String(cuerpo.clave || "");

  if (nombreUsuario.length < 4) {
    throw crearError(
      "El nombre de usuario debe tener al menos 4 caracteres.",
      400
    );
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) {
    throw crearError("Ingresa un correo electronico valido.", 400);
  }
  if (clave.length < 8) {
    throw crearError("La contrasena inicial debe tener al menos 8 caracteres.", 400);
  }

  const esFuncionario = Boolean(cuerpo.es_funcionario);
  const codigoFuncionario = String(cuerpo.codigo_funcionario || "").trim();
  const cargo = String(cuerpo.cargo || "").trim();
  const idUnidadFuncionario =
    cuerpo.id_unidad_funcionario !== undefined &&
    cuerpo.id_unidad_funcionario !== null &&
    String(cuerpo.id_unidad_funcionario).trim() !== ""
      ? validarId(cuerpo.id_unidad_funcionario, "La unidad del funcionario")
      : null;

  if (esFuncionario) {
    if (codigoFuncionario.length < 3) {
      throw crearError(
        "El codigo de funcionario debe tener al menos 3 caracteres.",
        400
      );
    }
    if (cargo.length < 3) {
      throw crearError("El cargo del funcionario es obligatorio.", 400);
    }
  }

  const idRol =
    cuerpo.id_rol !== undefined &&
    cuerpo.id_rol !== null &&
    String(cuerpo.id_rol).trim() !== ""
      ? validarId(cuerpo.id_rol, "El rol")
      : null;

  const alcance = String(cuerpo.alcance || "INSTITUCION")
    .trim()
    .toUpperCase();
  if (!["GLOBAL", "INSTITUCION", "UNIDAD"].includes(alcance)) {
    throw crearError("El alcance debe ser GLOBAL, INSTITUCION o UNIDAD.", 400);
  }

  if (alcance === "GLOBAL" && !scope.esGlobal) {
    throw crearError(
      "Solo un administrador GLOBAL puede asignar alcance GLOBAL.",
      403
    );
  }

  const idInstitucion =
    alcance === "GLOBAL"
      ? null
      : scope.idInstitucionScope !== null
      ? scope.idInstitucionScope
      : cuerpo.id_institucion
      ? validarId(cuerpo.id_institucion, "La institucion del rol")
      : null;

  if (idRol !== null && alcance !== "GLOBAL" && idInstitucion === null) {
    throw crearError(
      "Selecciona una institucion para el alcance seleccionado.",
      400
    );
  }

  const idUnidadRol =
    alcance === "UNIDAD" && cuerpo.id_unidad_rol
      ? validarId(cuerpo.id_unidad_rol, "La unidad del rol")
      : null;

  if (idRol !== null && alcance === "UNIDAD" && idUnidadRol === null) {
    throw crearError("Selecciona una unidad para el alcance UNIDAD.", 400);
  }

  const claveHash = await bcrypt.hash(clave, 10);

  return adminRepository.crearUsuarioInstitucional({
    nombreUsuario,
    correo,
    claveHash,
    esFuncionario,
    codigoFuncionario,
    cargo,
    idUnidadFuncionario,
    idRol,
    alcance,
    idInstitucion,
    idUnidadRol,
    idUsuarioActor: scope.idUsuarioActor,
  });
}

export async function asignarRolUsuario(auth, idUsuarioParam, cuerpo = {}) {
  const scope = verificarAccesoAdmin(auth, ["USUARIO_ROL_ADMINISTRAR"]);
  const idUsuario = validarId(idUsuarioParam, "El ID de usuario");
  const idRol = validarId(cuerpo.id_rol, "El rol");

  const alcance = String(cuerpo.alcance || "").trim().toUpperCase();
  if (!["GLOBAL", "INSTITUCION", "UNIDAD"].includes(alcance)) {
    throw crearError("El alcance debe ser GLOBAL, INSTITUCION o UNIDAD.", 400);
  }

  if (alcance === "GLOBAL" && !scope.esGlobal) {
    throw crearError(
      "Solo un administrador GLOBAL puede asignar roles de alcance GLOBAL.",
      403
    );
  }

  const idInstitucion =
    alcance === "GLOBAL"
      ? null
      : scope.idInstitucionScope !== null
      ? scope.idInstitucionScope
      : cuerpo.id_institucion
      ? validarId(cuerpo.id_institucion, "La institucion")
      : null;

  if (alcance !== "GLOBAL" && idInstitucion === null) {
    throw crearError("Selecciona una institucion para el rol.", 400);
  }

  const idUnidad =
    alcance === "UNIDAD" && cuerpo.id_unidad
      ? validarId(cuerpo.id_unidad, "La unidad organizativa")
      : null;

  if (alcance === "UNIDAD" && idUnidad === null) {
    throw crearError("Selecciona una unidad organizativa.", 400);
  }

  return adminRepository.asignarRolUsuario({
    idUsuario,
    idRol,
    alcance,
    idInstitucion,
    idUnidad,
    idUsuarioActor: scope.idUsuarioActor,
  });
}

export async function revocarRolUsuario(auth, idUsuarioRolParam) {
  const scope = verificarAccesoAdmin(auth, ["USUARIO_ROL_ADMINISTRAR"]);
  const idUsuarioRol = validarId(
    idUsuarioRolParam,
    "El ID de asignacion de rol"
  );

  return adminRepository.revocarRolUsuario({
    idUsuarioRol,
    idInstitucionScope: scope.idInstitucionScope,
    idUsuarioActor: scope.idUsuarioActor,
  });
}

export async function actualizarEstadoUsuario(
  auth,
  idUsuarioParam,
  cuerpo = {}
) {
  const scope = verificarAccesoAdmin(auth, ["USUARIO_ADMINISTRAR"]);
  const idUsuario = validarId(idUsuarioParam, "El ID de usuario");
  const estado = String(cuerpo.estado || "").trim().toUpperCase();

  if (!["ACTIVO", "INACTIVO", "BLOQUEADO"].includes(estado)) {
    throw crearError("El estado debe ser ACTIVO, INACTIVO o BLOQUEADO.", 400);
  }

  return adminRepository.cambiarEstadoUsuario({
    idUsuario,
    estado,
    idUsuarioActor: scope.idUsuarioActor,
  });
}