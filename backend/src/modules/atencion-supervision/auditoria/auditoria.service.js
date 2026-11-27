import * as auditoriaRepository from "./auditoria.repository.js";
import { crearError, tienePermiso } from "../comun/atencion.utils.js";

export async function consultarAuditoria(auth, filtros = {}) {
  const rol = auth.contexto_activo?.rol;
  const autorizado =
    tienePermiso(auth.permisos, "AUDITORIA_CONSULTAR") ||
    rol === "AUDITOR" ||
    rol === "SUPERVISOR_INSTITUCIONAL";

  if (!autorizado) {
    throw crearError(
      "No tienes permiso para consultar los registros de auditoria.",
      403
    );
  }

  const limite = Math.min(Math.max(Number(filtros.limite) || 25, 1), 100);
  const desplazamiento = Math.max(Number(filtros.desplazamiento) || 0, 0);

  return await auditoriaRepository.listarRegistrosAuditoria({
    operacion: filtros.operacion || "",
    entidadAfectada: filtros.entidad_afectada || filtros.entidad || "",
    limite,
    desplazamiento,
  });
}