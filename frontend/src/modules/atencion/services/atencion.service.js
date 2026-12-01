import { api } from "../../../api/http";

/** Consulta la bandeja respetando el contexto y permisos de la sesión activa. */
export async function listarSolicitudes({
  estado = "",
  vencidas = false,
  limite = 20,
  desplazamiento = 0,
  signal,
} = {}) {
  const params = {
    limite,
    desplazamiento,
  };

  if (estado) {
    params.estado = estado;
  }

  if (vencidas) {
    params.vencidas = true;
  }

  const { data: payload } = await api.get("/atencion/solicitudes", {
    params,
    signal,
  });

  if (!payload?.success) {
    throw new Error(
      payload?.message || "No se pudieron cargar las solicitudes."
    );
  }

  return payload.data;
}

export async function observarSolicitud(idSolicitud, descripcion) {
  const { data: payload } = await api.post(
    `/atencion/solicitudes/${idSolicitud}/observacion`,
    { descripcion }
  );
  if (!payload?.success) {
    throw new Error(payload?.message || "No se pudo observar la solicitud.");
  }
  return payload.data;
}

export async function aprobarSolicitud(idSolicitud, resultado) {
  const { data: payload } = await api.post(
    `/atencion/solicitudes/${idSolicitud}/aprobacion`,
    { resultado: resultado?.trim() || undefined }
  );
  if (!payload?.success) {
    throw new Error(payload?.message || "No se pudo aprobar la solicitud.");
  }
  return payload.data;
}

export async function rechazarSolicitud(idSolicitud, justificacion) {
  const { data: payload } = await api.post(
    `/atencion/solicitudes/${idSolicitud}/rechazo`,
    { justificacion }
  );
  if (!payload?.success) {
    throw new Error(payload?.message || "No se pudo rechazar la solicitud.");
  }
  return payload.data;
}

export async function listarFuncionariosAsignables(signal) {
  const { data: payload } = await api.get(
    "/atencion/funcionarios-asignables",
    { signal }
  );
  if (!payload?.success) {
    throw new Error(
      payload?.message || "No se pudieron cargar los funcionarios asignables."
    );
  }
  return payload.data || [];
}

export async function asignarSolicitud(idSolicitud, { idFuncionario, motivo }) {
  const { data: payload } = await api.post(
    `/atencion/solicitudes/${idSolicitud}/asignacion`,
    {
      idFuncionario: Number(idFuncionario),
      motivo: motivo?.trim() || undefined,
    }
  );
  if (!payload?.success) {
    throw new Error(payload?.message || "No se pudo asignar la solicitud.");
  }
  return payload.data;
}

export async function obtenerIndicadoresSupervision(signal) {
  const { data: payload } = await api.get("/atencion/indicadores", {
    signal,
  });
  if (!payload?.success) {
    throw new Error(
      payload?.message || "No se pudieron cargar los indicadores de supervisión."
    );
  }
  return payload.data;
}

export async function listarAuditoria(params = {}, signal) {
  const { data: payload } = await api.get("/atencion/auditoria", {
    params,
    signal,
  });
  if (!payload?.success) {
    throw new Error(
      payload?.message || "No se pudieron cargar los registros de auditoría."
    );
  }
  return payload.data;
}

export async function listarOrdenesCobro(params = {}, signal) {
  const { data: payload } = await api.get("/atencion/ordenes-cobro", {
    params,
    signal,
  });
  if (!payload?.success) {
    throw new Error(
      payload?.message || "No se pudieron cargar las órdenes de cobro."
    );
  }
  return payload.data;
}

export async function emitirOrdenCobro(body, signal) {
  const { data: payload } = await api.post("/atencion/ordenes-cobro", body, {
    signal,
  });
  if (!payload?.success) {
    throw new Error(
      payload?.message || "No se pudo emitir la orden de cobro."
    );
  }
  return payload.data;
}

export async function registrarIntentoPago(idOrden, body, signal) {
  const { data: payload } = await api.post(
    `/atencion/ordenes-cobro/${idOrden}/pagos`,
    body,
    { signal }
  );
  if (!payload?.success) {
    throw new Error(
      payload?.message || "No se pudo registrar el intento de pago."
    );
  }
  return payload.data;
}

export async function finalizarSolicitud(idSolicitud, resultado) {
  const { data: payload } = await api.post(
    `/atencion/solicitudes/${idSolicitud}/finalizacion`,
    { resultado: resultado?.trim() || undefined }
  );
  if (!payload?.success) {
    throw new Error(
      payload?.message || "No se pudo finalizar la solicitud."
    );
  }
  return payload.data;
}

export async function obtenerReporteGestion(params = {}, signal) {
  const { data: payload } = await api.get("/atencion/reportes", {
    params,
    signal,
  });
  if (!payload?.success) {
    throw new Error(
      payload?.message || "No se pudo generar el reporte de gestión."
    );
  }
  return payload.data;
}
export async function listarControlesSupervision(params = {}, signal) {
  const { data: payload } = await api.get("/atencion/controles", {
    params,
    signal,
  });
  if (!payload?.success) {
    throw new Error(
      payload?.message || "No se pudieron cargar los controles de supervisión."
    );
  }
  return payload.data || [];
}

export async function registrarControlSupervision(idSolicitud, body) {
  const { data: payload } = await api.post(
    `/atencion/solicitudes/${idSolicitud}/controles`,
    body
  );
  if (!payload?.success) {
    throw new Error(
      payload?.message || "No se pudo registrar el control de supervisión."
    );
  }
  return payload.data;
}