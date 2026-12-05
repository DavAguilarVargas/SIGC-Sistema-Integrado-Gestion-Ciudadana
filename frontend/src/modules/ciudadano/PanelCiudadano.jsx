import { useMemo, useState } from "react";
import "./PanelCiudadano.css";
import NotificacionesCiudadano from "./NotificacionesCiudadano";
import SeguimientoPage from "./SeguimientoPage";
import { useNotificaciones } from "./useNotificaciones";

function obtenerIniciales(nombre = "") {
  return nombre
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((parte) => parte[0]?.toUpperCase() ?? "")
    .join("");
}

function PanelCiudadano({
  usuario,
  solicitudes = [],
  onNewTramite,
  onOpenCatalogo,
  onContinueTramite,
  onLogout,
  seccionInicial = "inicio",
  codigoSeguimientoInicial = "",
}) {
  const [seccion, setSeccion] = useState(seccionInicial);
  const avisos = useNotificaciones();

  const nombre = usuario?.nombre_usuario || "Ciudadano";
  const iniciales = obtenerIniciales(nombre);

  const solicitudesPendientes = useMemo(
    () =>
      solicitudes.filter(
        (solicitud) =>
          !["FINALIZADA", "RECHAZADA", "CANCELADA"].includes(
            String(solicitud.estado || "").toUpperCase()
          )
      ),
    [solicitudes]
  );

  const solicitudesRecientes = solicitudes.slice(0, 5);

  return (
    <div className="panel-ciudadano">
      <aside className="ciudadano-sidebar">
        <div className="ciudadano-brand">
          <div className="ciudadano-brand-icon">SIGC</div>
          <div>
            <strong>SIGC</strong>
            <span>Portal ciudadano</span>
          </div>
        </div>

        <nav className="ciudadano-nav">
          <span className="ciudadano-nav-label">MI ESPACIO</span>

          <button
            className={seccion === "inicio" ? "activo" : ""}
            onClick={() => setSeccion("inicio")}
          >
            <span>⌂</span>
            Inicio
          </button>

          <button
            className={seccion === "solicitudes" ? "activo" : ""}
            onClick={() => setSeccion("solicitudes")}
          >
            <span>▤</span>
            Mis solicitudes
          </button>

          <button
            className={seccion === "notificaciones" ? "activo" : ""}
            onClick={() => setSeccion("notificaciones")}
          >
            <span>✉</span>
            Notificaciones
            {avisos.noLeidas > 0 && (
              <span className="ciudadano-nav-badge">{avisos.noLeidas}</span>
            )}
          </button>

          <span className="ciudadano-nav-label ciudadano-nav-extra">
            TRÁMITES
          </span>

          <button onClick={onOpenCatalogo}>
            <span>▦</span>
            Catálogo de trámites
          </button>
        </nav>

        <div className="ciudadano-sidebar-bottom">
          <div className="ciudadano-user-mini">
            <div className="ciudadano-avatar">{iniciales || "C"}</div>
            <div className="ciudadano-user-info">
              <strong>{nombre}</strong>
              <span>Cuenta ciudadana</span>
            </div>
          </div>

          <button className="ciudadano-logout" onClick={onLogout}>
            <span>↪</span>
            Cerrar sesión
          </button>
        </div>
      </aside>

      <main className="ciudadano-main">
        <header className="ciudadano-topbar">
          <div>
            <span className="ciudadano-breadcrumb">
              Portal ciudadano /{" "}
              {seccion === "inicio"
                ? "Inicio"
                : seccion === "solicitudes"
                  ? "Mis solicitudes"
                  : "Notificaciones"}
            </span>
          </div>

          <div className="ciudadano-top-user">
            <div className="ciudadano-avatar">{iniciales || "C"}</div>
            <span>{nombre}</span>
          </div>
        </header>

        {seccion === "inicio" && (
          <section className="ciudadano-content">
            <div className="ciudadano-welcome">
              <div>
                <span className="ciudadano-eyebrow">TU ESPACIO PERSONAL</span>
                <h1>¡Bienvenido, {nombre}!</h1>
                <p>
                  Gestiona tus trámites y consulta el estado de tus solicitudes
                  desde un solo lugar.
                </p>
              </div>

              <button
                className="ciudadano-primary-button"
                onClick={onNewTramite}
              >
                <span>＋</span>
                Iniciar nuevo trámite
              </button>

              {onContinueTramite && (
                <button
                  className="ciudadano-secondary-button"
                  onClick={onContinueTramite}
                >
                  Continuar trámite pendiente
                </button>
              )}
            </div>

            <div className="ciudadano-stats">
              <article className="ciudadano-stat-card">
                <div className="ciudadano-stat-icon">▤</div>
                <span>Total de solicitudes</span>
                <strong>{solicitudes.length}</strong>
              </article>

              <article className="ciudadano-stat-card">
                <div className="ciudadano-stat-icon pendiente">◷</div>
                <span>En proceso</span>
                <strong>{solicitudesPendientes.length}</strong>
              </article>

              <article className="ciudadano-stat-card">
                <div className="ciudadano-stat-icon completado">✓</div>
                <span>Finalizadas</span>
                <strong>
                  {
                    solicitudes.filter(
                      (solicitud) =>
                        String(solicitud.estado || "").toUpperCase() ===
                        "FINALIZADA"
                    ).length
                  }
                </strong>
              </article>
            </div>

            <div className="ciudadano-section-heading">
              <div>
                <h2>Solicitudes recientes</h2>
                <p>Consulta rápidamente tus últimos trámites.</p>
              </div>

              <button
                className="ciudadano-text-button"
                onClick={() => setSeccion("solicitudes")}
              >
                Ver todas
              </button>
            </div>

            {solicitudesRecientes.length > 0 ? (
              <div className="ciudadano-table-wrapper">
                <table className="ciudadano-table">
                  <thead>
                    <tr>
                      <th>Trámite</th>
                      <th>Código</th>
                      <th>Estado</th>
                    </tr>
                  </thead>
                  <tbody>
                    {solicitudesRecientes.map((solicitud) => (
                      <tr key={solicitud.id_solicitud}>
                        <td>{solicitud.nombre_tramite || "Trámite"}</td>
                        <td>{solicitud.codigo || "Pendiente"}</td>
                        <td>
                          <span className="ciudadano-status">
                            {solicitud.estado || "Sin estado"}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="ciudadano-empty">
                <div className="ciudadano-empty-icon">▤</div>
                <h3>Aún no tienes solicitudes</h3>
                <p>
                  Cuando inicies un trámite, podrás consultar aquí su
                  información y estado.
                </p>
                <button
                  className="ciudadano-secondary-button"
                  onClick={onNewTramite}
                >
                  Explorar trámites
                </button>
              </div>
            )}

            <div className="ciudadano-quick-grid">
              <button
                className="ciudadano-quick-card"
                onClick={() => setSeccion("solicitudes")}
              >
                <span className="quick-icon">▤</span>
                <strong>Mis solicitudes</strong>
                <span>Consulta tus trámites registrados.</span>
              </button>

              <button
                className="ciudadano-quick-card"
                onClick={() => setSeccion("notificaciones")}
              >
                <span className="quick-icon">✉</span>
                <strong>Notificaciones</strong>
                <span>Revisa los avisos sobre tus trámites.</span>
              </button>

              <button
                className="ciudadano-quick-card"
                onClick={onOpenCatalogo}
              >
                <span className="quick-icon">▦</span>
                <strong>Catálogo</strong>
                <span>Encuentra el trámite que necesitas.</span>
              </button>
            </div>
          </section>
        )}

        {seccion === "solicitudes" && (
          <section className="ciudadano-content">
            <SeguimientoPage
              embebido
              codigoInicial={codigoSeguimientoInicial}
              onBack={onOpenCatalogo}
            />
          </section>
        )}

        {seccion === "notificaciones" && (
          <NotificacionesCiudadano
            notificaciones={avisos.notificaciones}
            noLeidas={avisos.noLeidas}
            cargando={avisos.cargando}
            error={avisos.error}
            onMarcarLeida={avisos.marcarLeida}
            onMarcarTodas={avisos.marcarTodas}
            onRecargar={avisos.recargar}
          />
        )}
      </main>
    </div>
  );
}

export default PanelCiudadano;