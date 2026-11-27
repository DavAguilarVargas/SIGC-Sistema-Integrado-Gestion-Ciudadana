import * as pagosRepository from "./pagos.repository.js";
import { crearError } from "../comun/atencion.utils.js";

function extraerIdUsuario(auth = {}) {
  return (
    auth?.usuario?.id_usuario ??
    auth?.user?.id_usuario ??
    auth?.user?.id ??
    auth?.id_usuario ??
    auth?.sub ??
    null
  );
}

export async function obtenerOrdenesCobro(auth, filtros = {}) {
  const rol = auth?.contexto_activo?.rol ?? auth?.rol ?? null;
  const idInstitucion =
    rol === "AUDITOR"
      ? null
      : auth?.contexto_activo?.id_institucion ?? auth?.id_institucion ?? null;

  return await pagosRepository.listarOrdenesConPagos({
    idInstitucion,
    estado: filtros.estado || "",
  });
}

export async function generarOrdenCobro(auth, payload = {}) {
  const idSolicitud = Number(payload.id_solicitud);
  const importe = Number(payload.importe);
  const idUsuario = extraerIdUsuario(auth);

  if (!Number.isInteger(idSolicitud) || idSolicitud <= 0) {
    throw crearError("Debes indicar una solicitud válida.", 400);
  }
  if (!Number.isFinite(importe) || importe <= 0) {
    throw crearError("El importe de la orden debe ser mayor a cero.", 400);
  }
  if (!idUsuario) {
    throw crearError(
      "No se pudo identificar el usuario autenticado en la sesión.",
      401
    );
  }

  return await pagosRepository.emitirOrdenCobroTransaccion({
    idSolicitud,
    importe,
    idUsuario,
  });
}

export async function procesarPago(auth, idOrdenParam, payload = {}) {
  const idOrden = Number(idOrdenParam);
  const idUsuario = extraerIdUsuario(auth);

  if (!Number.isInteger(idOrden) || idOrden <= 0) {
    throw crearError("Identificador de orden inválido.", 400);
  }
  if (!idUsuario) {
    throw crearError(
      "No se pudo identificar el usuario autenticado en la sesión.",
      401
    );
  }

  const aprobar = payload.aprobar !== false;
  const medioPago = ["EFECTIVO", "DIGITAL", "QR"].includes(
    String(payload.medio_pago || "").toUpperCase()
  )
    ? String(payload.medio_pago).toUpperCase()
    : "QR";

  return await pagosRepository.registrarIntentoPagoTransaccion({
    idOrden,
    medioPago,
    importeIntentado: payload.importe_intentado
      ? Number(payload.importe_intentado)
      : null,
    referenciaExterna: payload.referencia_externa || "",
    aprobar,
    resultadoTexto: payload.resultado || "",
    idUsuario,
  });
}