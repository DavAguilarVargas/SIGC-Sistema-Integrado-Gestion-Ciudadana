import { api } from "../../api/http";

function extraerData(payload, mensajeError) {
  if (!payload?.success) {
    throw new Error(payload?.message || mensajeError);
  }
  return payload.data;
}

export async function listarInstitucionesAdmin(signal) {
  const { data } = await api.get("/administracion/instituciones", { signal });
  return extraerData(data, "No se pudieron cargar las instituciones.") || [];
}

export async function crearInstitucionAdmin(body) {
  const { data } = await api.post("/administracion/instituciones", body);
  return extraerData(data, "No se pudo crear la institución.");
}

export async function cambiarEstadoInstitucionAdmin(idInstitucion, estado) {
  const { data } = await api.patch(
    `/administracion/instituciones/${idInstitucion}/estado`,
    { estado }
  );
  return extraerData(data, "No se pudo actualizar el estado de la institución.");
}

export async function listarUnidadesAdmin(params = {}, signal) {
  const { data } = await api.get("/administracion/unidades", {
    params,
    signal,
  });
  return extraerData(data, "No se pudieron cargar las unidades.") || [];
}

export async function crearUnidadAdmin(body) {
  const { data } = await api.post("/administracion/unidades", body);
  return extraerData(data, "No se pudo crear la unidad organizativa.");
}

export async function cambiarEstadoUnidadAdmin(idUnidad, estado) {
  const { data } = await api.patch(
    `/administracion/unidades/${idUnidad}/estado`,
    { estado }
  );
  return extraerData(data, "No se pudo actualizar el estado de la unidad.");
}

export async function listarTramitesAdmin(params = {}, signal) {
  const { data } = await api.get("/administracion/tramites", {
    params,
    signal,
  });
  return extraerData(data, "No se pudieron cargar los trámites.") || [];
}

export async function crearTramiteAdmin(body) {
  const { data } = await api.post("/administracion/tramites", body);
  return extraerData(data, "No se pudo crear el trámite.");
}

export async function cambiarEstadoTramiteAdmin(idTramite, estado) {
  const { data } = await api.patch(
    `/administracion/tramites/${idTramite}/estado`,
    { estado }
  );
  return extraerData(data, "No se pudo actualizar el estado del trámite.");
}

export async function listarRolesAdmin(signal) {
  const { data } = await api.get("/administracion/roles", { signal });
  return extraerData(data, "No se pudieron cargar los roles.") || [];
}

export async function listarUsuariosAdmin(signal) {
  const { data } = await api.get("/administracion/usuarios", { signal });
  return extraerData(data, "No se pudieron cargar los usuarios.") || [];
}

export async function crearUsuarioAdmin(body) {
  const { data } = await api.post("/administracion/usuarios", body);
  return extraerData(data, "No se pudo crear el usuario.");
}

export async function asignarRolUsuarioAdmin(idUsuario, body) {
  const { data } = await api.post(
    `/administracion/usuarios/${idUsuario}/roles`,
    body
  );
  return extraerData(data, "No se pudo asignar el rol.");
}

export async function revocarRolUsuarioAdmin(idUsuarioRol) {
  const { data } = await api.delete(
    `/administracion/usuario-roles/${idUsuarioRol}`
  );
  return extraerData(data, "No se pudo revocar el rol.");
}

export async function cambiarEstadoUsuarioAdmin(idUsuario, estado) {
  const { data } = await api.patch(
    `/administracion/usuarios/${idUsuario}/estado`,
    { estado }
  );
  return extraerData(data, "No se pudo actualizar el estado del usuario.");
}