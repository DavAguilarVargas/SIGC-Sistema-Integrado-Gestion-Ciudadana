import EstadoSolicitud from "./EstadoSolicitud";

const ESTADOS_NO_ASIGNABLES = ["FINALIZADA", "RECHAZADA", "CANCELADA"];

function fechaCorta(valor) {
  if (!valor) return "No definida";
  const fecha = new Date(valor);
  if (Number.isNaN(fecha.getTime())) return "No definida";
  return new Intl.DateTimeFormat("es-BO", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(fecha);
}

export default function BandejaSolicitudes({
  items,
  cargando,
  error,
  alcance,
  pagina,
  totalPaginas,
  total,
  puedeSupervisar = false,
  onAnterior,
  onSiguiente,
  onReintentar,
  onAbrirAccion,
}) {
  if (cargando) {
    return (
      <div className="atencion-state" role="status">
        <span className="atencion-spinner" />
        <strong>Cargando solicitudes</strong>
        <p>Estamos consultando las solicitudes disponibles para tu contexto.</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="atencion-state atencion-state--error" role="alert">
        <span className="atencion-state__icon">!</span>
        <strong>No fue posible cargar la bandeja</strong>
        <p>{error}</p>
        <button
          className="atencion-button atencion-button--primary"
          type="button"
          onClick={onReintentar}
        >
          Reintentar
        </button>
      </div>
    );
  }

  return (
    <section className="atencion-list-panel">
      <div className="atencion-list-panel__heading">
        <div>
          <h2>Solicitudes</h2>
          <p>
            {total} {total === 1 ? "resultado" : "resultados"}
            {alcance ? ` · Alcance: ${alcance.toLowerCase()}` : ""}
          </p>
        </div>
        <span className="atencion-list-panel__count">
          {items.length} en esta página
        </span>
      </div>

      {items.length === 0 ? (
        <div className="atencion-empty">
          <span className="atencion-empty__icon">⌕</span>
          <strong>No se encontraron solicitudes</strong>
          <p>Prueba cambiando los filtros o vuelve a consultar más tarde.</p>
        </div>
      ) : (
        <div className="atencion-table-wrap">
          <table className="atencion-table">
            <thead>
              <tr>
                <th>Solicitud</th>
                <th>Trámite e institución</th>
                <th>Turno</th>
                <th>Fecha límite</th>
                <th>Estado</th>
                <th>Funcionario asignado</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {items.map((solicitud) => {
                const puedeDecidir = solicitud.estado_actual === "EN_REVISION";
                const puedeFinalizar = solicitud.estado_actual === "EN_EMISION";
                const puedeAsignar = !ESTADOS_NO_ASIGNABLES.includes(
                  solicitud.estado_actual
                );
                const esReasignacion = Boolean(solicitud.funcionario_asignado);

                return (
                  <tr key={solicitud.id_solicitud}>
                    <td>
                      <strong className="atencion-table__code">
                        {solicitud.codigo_solicitud ||
                          `Solicitud #${solicitud.id_solicitud}`}
                      </strong>
                      <small>
                        Registrada: {fechaCorta(solicitud.fecha_registro)}
                      </small>
                      {solicitud.vencida && (
                        <span className="atencion-overdue">Fuera de plazo</span>
                      )}
                    </td>
                    <td>
                      <strong>{solicitud.tramite || "Trámite sin nombre"}</strong>
                      <small>
                        {solicitud.institucion || "Institución no disponible"}
                      </small>
                    </td>
                    <td>
                      {solicitud.posicion_cola != null ? (
                        <strong>
                          {solicitud.posicion_cola} de {solicitud.total_cola}
                        </strong>
                      ) : (
                        <span className="atencion-unassigned">—</span>
                      )}
                    </td>
                    <td>{fechaCorta(solicitud.fecha_limite)}</td>
                    <td>
                      <EstadoSolicitud estado={solicitud.estado_actual} />
                    </td>
                    <td>
                      {solicitud.funcionario_asignado || (
                        <span className="atencion-unassigned">Sin asignar</span>
                      )}
                    </td>
                    <td>
                      <div className="atencion-row-actions">
                        <button
                          className="atencion-button atencion-button--light"
                          type="button"
                          disabled={!puedeAsignar}
                          onClick={() => onAbrirAccion?.(solicitud, "asignar")}
                        >
                          {esReasignacion ? "Reasignar" : "Asignar"}
                        </button>
                        <button
                          className="atencion-button atencion-button--light"
                          type="button"
                          disabled={!puedeDecidir}
                          onClick={() => onAbrirAccion?.(solicitud, "observar")}
                        >
                          Observar
                        </button>
                        <button
                          className="atencion-button atencion-button--primary"
                          type="button"
                          disabled={!puedeDecidir}
                          onClick={() => onAbrirAccion?.(solicitud, "aprobar")}
                        >
                          Aprobar
                        </button>
                        <button
                          className="atencion-button atencion-button--danger"
                          type="button"
                          disabled={!puedeDecidir}
                          onClick={() => onAbrirAccion?.(solicitud, "rechazar")}
                        >
                          Rechazar
                        </button>
                        {puedeFinalizar && (
                          <button
                            className="atencion-button atencion-button--primary"
                            type="button"
                            onClick={() =>
                              onAbrirAccion?.(solicitud, "finalizar")
                            }
                          >
                            Emitir y finalizar
                          </button>
                        )}
                        {puedeSupervisar && (
                          <button
                            className="atencion-button atencion-button--light"
                            type="button"
                            onClick={() =>
                              onAbrirAccion?.(solicitud, "control")
                            }
                          >
                            Control
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <div className="atencion-pagination">
        <span>
          Página {pagina} de {Math.max(totalPaginas, 1)}
        </span>
        <div>
          <button
            className="atencion-button atencion-button--light"
            type="button"
            onClick={onAnterior}
            disabled={pagina <= 1}
          >
            Anterior
          </button>
          <button
            className="atencion-button atencion-button--light"
            type="button"
            onClick={onSiguiente}
            disabled={pagina >= totalPaginas || total === 0}
          >
            Siguiente
          </button>
        </div>
      </div>
    </section>
  );
}