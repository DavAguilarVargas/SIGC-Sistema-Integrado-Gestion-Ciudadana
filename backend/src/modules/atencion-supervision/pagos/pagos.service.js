import * as pagosRepository from "./pagos.repository.js";
import {
  crearError,
  tienePermiso,
  validarIdPositivo,
} from "../comun/atencion.utils.js";

function extraerIdUsuario(auth = {}) {
  return (
    auth?.id_usuario ??
    auth?.usuario?.id_usuario ??
    auth?.user?.id_usuario ??
    auth?.user?.id ??
    auth?.sub ??
    null
  );
}

function resolverAlcanceActor(auth, { permitirAuditor = false } = {}) {
  const idUsuario = extraerIdUsuario(auth);
  if (!idUsuario) {
    throw crearError(
      "No se pudo identificar el usuario autenticado en la sesión.",
      401
    );
  }

  const contexto = auth?.contexto_activo || {};
  const rol = contexto?.rol ?? auth?.rol ?? null;

  if (rol === "AUDITOR") {
    if (!permitirAuditor) {
      throw crearError(
        "El perfil Auditor tiene acceso de solo lectura.",
        403
      );
    }
    return { tipo: "AUDITOR", idUsuario, idInstitucion: null };
  }

  if (contexto?.id_institucion !== null && contexto?.id_institucion !== undefined) {
    return {
      tipo: "INSTITUCIONAL",
      idUsuario,
      idInstitucion: Number(contexto.id_institucion),
      permisos: auth?.permisos || [],
    };
  }

  // Sin contexto institucional activo: opera como ciudadano sobre sus propias solicitudes.
  return { tipo: "CIUDADANO", idUsuario, idInstitucion: null };
}

export async function obtenerOrdenesCobro(auth, filtros = {}) {
  const alcance = resolverAlcanceActor(auth, { permitirAuditor: true });
  const idSolicitud =
    filtros.id_solicitud !== undefined && filtros.id_solicitud !== ""
      ? validarIdPositivo(filtros.id_solicitud, "El ID de solicitud")
      : null;

  return await pagosRepository.listarOrdenesConPagos({
    alcance,
    idSolicitud,
    estado: filtros.estado || "",
  });
}

export async function generarOrdenCobro(auth, payload = {}) {
  const alcance = resolverAlcanceActor(auth, { permitirAuditor: false });

  if (alcance.tipo === "INSTITUCIONAL") {
    const autorizado =
      tienePermiso(alcance.permisos, "ORDEN_COBRO_EMITIR") ||
      tienePermiso(alcance.permisos, "ESTADO_SOLICITUD_ACTUALIZAR") ||
      tienePermiso(alcance.permisos, "SOLICITUD_ASIGNAR");
    if (!autorizado) {
      throw crearError(
        "No tienes permiso para emitir órdenes de cobro en esta institución.",
        403
      );
    }
  }

  const idSolicitud = validarIdPositivo(
    payload.id_solicitud,
    "El ID de solicitud"
  );

  // Importe opcional solo como respaldo institucional si el trámite no tuviera costo fijo.
  const importeManual =
    payload.importe !== undefined &&
    payload.importe !== null &&
    payload.importe !== ""
      ? Number(payload.importe)
      : null;

  if (
    importeManual !== null &&
    (!Number.isFinite(importeManual) || importeManual <= 0)
  ) {
    throw crearError("El importe indicado debe ser mayor a cero.", 400);
  }

  return await pagosRepository.emitirOrdenCobroTransaccion({
    idSolicitud,
    alcance,
    importeManual,
  });
}

export async function procesarPago(auth, idOrdenParam, payload = {}) {
  const alcance = resolverAlcanceActor(auth, { permitirAuditor: false });

  if (alcance.tipo === "INSTITUCIONAL") {
    const autorizado =
      tienePermiso(alcance.permisos, "PAGO_REGISTRAR") ||
      tienePermiso(alcance.permisos, "ESTADO_SOLICITUD_ACTUALIZAR") ||
      tienePermiso(alcance.permisos, "SOLICITUD_ASIGNAR");
    if (!autorizado) {
      throw crearError(
        "No tienes permiso para registrar pagos en esta institución.",
        403
      );
    }
  }

  const idOrden = validarIdPositivo(idOrdenParam, "El ID de orden");
  const aprobar = payload.aprobar !== false;
  const medio = String(payload.medio_pago || "QR").toUpperCase();
  const medioPago = ["EFECTIVO", "DIGITAL", "QR"].includes(medio) ? medio : "QR";

  const referenciaExterna = String(payload.referencia_externa || "").trim();
  if (referenciaExterna.length > 100) {
    throw crearError(
      "La referencia externa no puede superar los 100 caracteres.",
      400
    );
  }

  const resultadoTexto = String(payload.resultado || "").trim();
  if (resultadoTexto.length > 250) {
    throw crearError(
      "El detalle del resultado no puede superar los 250 caracteres.",
      400
    );
  }

  return await pagosRepository.registrarIntentoPagoTransaccion({
    idOrden,
    alcance,
    medioPago,
    referenciaExterna,
    aprobar,
    resultadoTexto,
  });
}