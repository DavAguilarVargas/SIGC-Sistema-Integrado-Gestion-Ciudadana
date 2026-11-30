import "./NotificacionesCiudadano.css";

const TIPOS = {
  SOLICITUD_OBSERVADA: { etiqueta: "Observación", clase: "observada" },
  SOLICITUD_APROBADA: { etiqueta: "Aprobada", clase: "aprobada" },
  SOLICITUD_RECHAZADA: { etiqueta: "Rechazada", clase: "rechazada" },
};

function formatearFecha(valor) {
  const fecha = new Date(valor);

  if (Number.isNaN(fecha.getTime())) return "";

  return fecha.toLocaleString("es-BO", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function NotificacionesCiudadano({
  notificaciones,
  noLeidas,
  cargando,
  error,
  onMarcarLeida,
  onMarcarTodas,
  onRecargar,
}) {
  return (
    <section className="ciudadano-content">
      <div className="ciudadano-page-heading">
        <span className="ciudadano-eyebrow">AVISOS</span>
        <h1>Notificaciones</h1>
        <p>
          Aquí aparecen los cambios importantes de tus solicitudes: observaciones,
          aprobaciones y rechazos.
        </p>
      </div>

      <div className="notif-toolbar">
        <span>
          {noLeidas > 0
            ? `${noLeidas} sin leer`
            : "No tienes notificaciones sin leer"}
        </span>

        <div className="notif-toolbar__actions">
          <button type="button" onClick={onRecargar}>
            Actualizar
          </button>
          <button
            type="button"
            onClick={onMarcarTodas}
            disabled={noLeidas === 0}
          >
            Marcar todas como leídas
          </button>
        </div>
      </div>

      {error && (
        <p className="notif-error" role="alert">
          {error}
        </p>
      )}

      {cargando ? (
        <p className="notif-empty">Cargando notificaciones…</p>
      ) : notificaciones.length === 0 ? (
        <div className="ciudadano-empty">
          <div className="ciudadano-empty-icon">✉</div>
          <h3>Sin notificaciones</h3>
          <p>Cuando haya novedades en tus solicitudes las verás aquí.</p>
        </div>
      ) : (
        <ul className="notif-list">
          {notificaciones.map((n) => {
            const tipo = TIPOS[n.tipo] || {
              etiqueta: "Aviso",
              clase: "general",
            };

            return (
              <li
                key={n.id_notificacion}
                className={`notif-item ${n.no_leida ? "notif-item--nueva" : ""}`}
              >
                <div className="notif-item__top">
                  <span className={`notif-tag notif-tag--${tipo.clase}`}>
                    {tipo.etiqueta}
                  </span>
                  {n.codigo_solicitud && <strong>{n.codigo_solicitud}</strong>}
                  <time>{formatearFecha(n.fecha_generacion)}</time>
                </div>

                <p>{n.mensaje}</p>

                {n.no_leida && (
                  <button
                    type="button"
                    className="notif-item__read"
                    onClick={() => onMarcarLeida(n.id_notificacion)}
                  >
                    Marcar como leída
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

export default NotificacionesCiudadano;
