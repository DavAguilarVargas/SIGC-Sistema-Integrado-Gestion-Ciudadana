import { useCallback, useEffect, useMemo, useState } from "react";
import { listarSolicitudes, obtenerSolicitud } from "./ciudadano.api";
import "../../App.css";

const ETIQUETAS_ESTADO_SOLICITUD = {
  REGISTRADA: "Registrada",
  EN_REVISION: "En revisión",
  OBSERVADA: "Observada",
  EN_CORRECCION: "En corrección",
  APROBADA: "Aprobada",
  PENDIENTE_PAGO: "Pendiente de pago",
  EN_EMISION: "En emisión",
  RECHAZADA: "Rechazada",
  FINALIZADA: "Finalizada",
  CANCELADA: "Cancelada",
};

const ETIQUETAS_ESTADO_DOCUMENTO = {
  PENDIENTE: "Pendiente de revisión",
  VALIDADO: "Validado",
  OBSERVADO: "Observado",
  RECHAZADO: "Rechazado",
};

function formatearFecha(valor) {
  if (!valor) return "No registrada";
  const fecha = new Date(valor);
  if (Number.isNaN(fecha.getTime())) return String(valor);
  return fecha.toLocaleString("es-BO", {
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatearFechaCorta(valor) {
  if (!valor) return "Sin fecha límite";
  const fecha = new Date(valor);
  if (Number.isNaN(fecha.getTime())) return String(valor);
  return fecha.toLocaleDateString("es-BO", {
    year: "numeric",
    month: "short",
    day: "2-digit",
  });
}

function etiquetaEstadoSolicitud(estado) {
  return ETIQUETAS_ESTADO_SOLICITUD[estado] || estado || "Sin estado";
}

function etiquetaEstadoDocumento(estado) {
  return ETIQUETAS_ESTADO_DOCUMENTO[estado] || estado || "Pendiente";
}

// Mensaje de transparencia sobre la cola de atención del trámite.
// posicion_cola / total_cola vienen del backend; son null si la solicitud
// no está esperando atención de la institución.
function describirCola(sol) {
  const posicion = sol?.posicion_cola;
  const total = sol?.total_cola;

  if (posicion != null && total != null) {
    const delante = posicion - 1;
    return {
      activa: true,
      etiqueta: `Turno ${posicion} de ${total}`,
      mensaje:
        delante === 0
          ? "Tu solicitud es la próxima en ser atendida."
          : `Hay ${delante} ${delante === 1 ? "solicitud" : "solicitudes"} antes que la tuya en este trámite.`,
    };
  }

  if (sol?.estado_actual === "OBSERVADA" || sol?.estado_actual === "EN_CORRECCION") {
    return {
      activa: false,
      etiqueta: "Fuera de la cola",
      mensaje:
        "Tu solicitud vuelve a la cola cuando corrijas las observaciones y la reenvíes.",
    };
  }

  if (sol?.estado_actual === "PENDIENTE_PAGO") {
    return {
      activa: false,
      etiqueta: "Pendiente de pago",
      mensaje: "Tu solicitud continuará cuando se confirme el pago.",
    };
  }

  return null;
}

function SeguimientoPage({ onBack, codigoInicial = "" }) {
  const [solicitudes, setSolicitudes] = useState([]);
  const [cargandoLista, setCargandoLista] = useState(true);
  const [errorLista, setErrorLista] = useState("");

  const [busqueda, setBusqueda] = useState(codigoInicial);
  const [filtroEstado, setFiltroEstado] = useState("");

  const [solicitudSeleccionadaId, setSolicitudSeleccionadaId] = useState(null);
  const [detalle, setDetalle] = useState(null);
  const [cargandoDetalle, setCargandoDetalle] = useState(false);
  const [errorDetalle, setErrorDetalle] = useState("");

  const [recarga, setRecarga] = useState(0);

  function buscarSolicitud(event) {
    event.preventDefault();

    const codigo = busqueda.trim().toLowerCase();

    if (!codigo) return;

    const encontrada = solicitudes.find(
        (sol) =>
        String(sol.codigo_solicitud || "").toLowerCase() === codigo
    );

    if (encontrada) {
        setSolicitudSeleccionadaId(
        encontrada.id_solicitud ?? encontrada.id
        );
        setErrorDetalle("");
    } else {
        setErrorDetalle("No encontramos una solicitud con ese código.");
    }
    }

  const cargarListado = useCallback(async () => {
    setCargandoLista(true);
    setErrorLista("");

    try {
      const data = await listarSolicitudes();
      const lista = Array.isArray(data)
        ? data
        : Array.isArray(data?.solicitudes)
          ? data.solicitudes
          : [];

      setSolicitudes(lista);

      if (lista.length > 0 && !solicitudSeleccionadaId) {
        const coincidenciaInicial = codigoInicial
          ? lista.find(
              (item) =>
                String(item.codigo_solicitud || "")
                  .toLowerCase()
                  .includes(codigoInicial.toLowerCase())
            )
          : null;

        const inicial = coincidenciaInicial || lista[0];
        const idInicial = inicial?.id_solicitud ?? inicial?.id ?? null;
        if (idInicial) {
          setSolicitudSeleccionadaId(idInicial);
        }
      }
    } catch (error) {
      setErrorLista(
        error.response?.data?.message ||
          error.message ||
          "No fue posible consultar tus solicitudes en este momento."
      );
    } finally {
      setCargandoLista(false);
    }
  }, [codigoInicial, solicitudSeleccionadaId]);

  useEffect(() => {
    cargarListado();
  }, [cargarListado, recarga]);

  useEffect(() => {
    if (!solicitudSeleccionadaId) {
      setDetalle(null);
      return;
    }

    let cancelado = false;

    async function cargarDetalle() {
      setCargandoDetalle(true);
      setErrorDetalle("");

      try {
        const data = await obtenerSolicitud(solicitudSeleccionadaId);
        if (!cancelado) {
          setDetalle(data?.solicitud || data || null);
        }
      } catch (error) {
        if (!cancelado) {
          setErrorDetalle(
            error.response?.data?.message ||
              error.message ||
              "No fue posible cargar el seguimiento de esta solicitud."
          );
        }
      } finally {
        if (!cancelado) {
          setCargandoDetalle(false);
        }
      }
    }

    cargarDetalle();

    return () => {
      cancelado = true;
    };
  }, [solicitudSeleccionadaId, recarga]);

  const solicitudesFiltradas = useMemo(() => {
    const termino = busqueda.trim().toLowerCase();

    return solicitudes.filter((sol) => {
      const cumpleEstado =
        !filtroEstado || sol.estado_actual === filtroEstado;

      if (!cumpleEstado) return false;
      if (!termino) return true;

      const codigo = String(sol.codigo_solicitud || "").toLowerCase();
      const tramite = String(
        sol.tramite || sol.nombre_tramite || ""
      ).toLowerCase();
      const institucion = String(sol.institucion || "").toLowerCase();

      return (
        codigo.includes(termino) ||
        tramite.includes(termino) ||
        institucion.includes(termino)
      );
    });
  }, [solicitudes, busqueda, filtroEstado]);

  const historial = useMemo(() => {
    if (!detalle) return [];
    if (Array.isArray(detalle.historial)) return detalle.historial;
    if (Array.isArray(detalle.historial_estado)) return detalle.historial_estado;
    return [];
  }, [detalle]);

  const documentos = useMemo(() => {
    if (!detalle || !Array.isArray(detalle.documentos)) return [];
    return detalle.documentos;
  }, [detalle]);

  const cola = useMemo(() => describirCola(detalle), [detalle]);

  const requiereAtencionCiudadana =
    detalle?.estado_actual === "OBSERVADA" ||
    detalle?.estado_actual === "EN_CORRECCION";

  return (
    <div className="app-shell">
      <div className="top-strip">
        <div className="container top-strip__inner">
          <span>SERVICIOS PÚBLICOS · EXPERIENCIA CIUDADANA</span>
          <span className="top-strip__right">
            <span className="status-dot" />
            Consulta y seguimiento de solicitudes
          </span>
        </div>
      </div>

      <header className="site-header">
        <div className="container site-header__inner">
          <a
            className="brand"
            href="#catalogo"
            onClick={(e) => {
              e.preventDefault();
              onBack?.();
            }}
          >
            <span className="brand-mark">S</span>
            <span className="brand-copy">
              <strong>SIGC</strong>
              <small>Sistema Integrado de Gestión Ciudadana</small>
            </span>
          </a>

          <button
            type="button"
            className="secondary-button"
            style={{ marginTop: 0 }}
            onClick={onBack}
          >
            Volver al panel ciudadano
          </button>
        </div>
      </header>

      <main className="catalog-section">
        <div className="container">
          <div className="section-heading">
            <div>
              <div className="eyebrow eyebrow--dark">
                <span className="eyebrow__line" />
                SEGUIMIENTO CIUDADANO
              </div>
              <h2>Mis solicitudes y estado de trámite</h2>
              <p>
                Busca por código de seguimiento o trámite y revisa el historial
                de cambios y observaciones.
              </p>
            </div>
          </div>

          <form
            className="search-panel"
            onSubmit={buscarSolicitud}
            style={{ marginBottom: "24px" }}
          >
            <label className="search-field">
              <span className="field-label">Código o nombre de trámite</span>
              <span className="search-field__control">
                <input
                  type="search"
                  value={busqueda}
                  onChange={(e) => setBusqueda(e.target.value)}
                  placeholder="Ej. SIGC-DEMO-SOL-001 o Licencia"
                />
              </span>
            </label>

            <span className="search-panel__divider" />

            <label className="institution-field">
              <span className="field-label">Estado</span>
              <span className="institution-field__control">
                <select
                  value={filtroEstado}
                  onChange={(e) => setFiltroEstado(e.target.value)}
                >
                  <option value="">Todos los estados</option>
                  {Object.entries(ETIQUETAS_ESTADO_SOLICITUD).map(
                    ([codigo, etiqueta]) => (
                      <option key={codigo} value={codigo}>
                        {etiqueta}
                      </option>
                    )
                  )}
                </select>
              </span>
            </label>

            <button
              type="button"
              className="search-button"
              onClick={() => setRecarga((n) => n + 1)}
            >
              <span>Actualizar</span>
            </button>
          </form>

          {errorLista && (
            <div className="inline-notice" role="alert" style={{ marginBottom: "20px" }}>
              <span>{errorLista}</span>
              <button type="button" onClick={() => setRecarga((n) => n + 1)}>
                Reintentar
              </button>
            </div>
          )}

          {cargandoLista ? (
            <div className="loading-state" role="status">
              <span className="loading-spinner" />
              <strong>Consultando solicitudes</strong>
              <span>Obteniendo tus registros y estados actuales.</span>
            </div>
          ) : solicitudesFiltradas.length === 0 ? (
            <div className="empty-state">
              <span className="empty-state__eyebrow">SIN SOLICITUDES</span>
              <h3>No encontramos solicitudes para mostrar</h3>
              <p>
                Si acabas de iniciar una gestión o el servicio de solicitudes
                aún no está habilitado en el servidor, vuelve al catálogo o
                reintenta más tarde.
              </p>
              <button
                type="button"
                className="secondary-button"
                onClick={onBack}
              >
                Explorar catálogo de trámites
              </button>
            </div>
          ) : (
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "minmax(280px, 1fr) minmax(340px, 1.4fr)",
                gap: "20px",
                alignItems: "start",
              }}
            >
              <section
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: "12px",
                }}
              >
                {solicitudesFiltradas.map((sol) => {
                  const idSol = sol.id_solicitud ?? sol.id;
                  const estaActiva = idSol === solicitudSeleccionadaId;

                  return (
                    <article
                      key={idSol || sol.codigo_solicitud}
                      className="tramite-card"
                      style={{
                        minHeight: "auto",
                        borderColor: estaActiva
                          ? "var(--sigc-green)"
                          : "var(--sigc-border)",
                        background: estaActiva ? "#fbfcfa" : "#ffffff",
                      }}
                    >
                      <div className="tramite-card__top">
                        <span className="tramite-card__category">
                          {sol.codigo_solicitud || `SOL-${idSol}`}
                        </span>
                        <span className="demo-badge">
                          {etiquetaEstadoSolicitud(sol.estado_actual)}
                        </span>
                      </div>

                      <h3>
                        {sol.tramite ||
                          sol.nombre_tramite ||
                          "Trámite ciudadano"}
                      </h3>

                      {sol.institucion && (
                        <span className="tramite-card__institution">
                          {sol.institucion}
                        </span>
                      )}

                      {sol.posicion_cola != null && (
                        <span
                          className="demo-badge"
                          title="Posición de tu solicitud en la cola de atención"
                          style={{ alignSelf: "flex-start" }}
                        >
                          {describirCola(sol).etiqueta}
                        </span>
                      )}

                      <div className="tramite-card__metadata">
                        <div>
                          <span>
                            Registro: {formatearFechaCorta(sol.fecha_registro)}
                          </span>
                        </div>
                        <div>
                          <span>
                            Límite: {formatearFechaCorta(sol.fecha_limite)}
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        className="tramite-card__action"
                        onClick={() => setSolicitudSeleccionadaId(idSol)}
                      >
                        <span>
                          {estaActiva ? "Viendo seguimiento" : "Ver seguimiento"}
                        </span>
                        <span>→</span>
                      </button>
                    </article>
                  );
                })}
              </section>

              <section
                className="tramite-card"
                style={{ minHeight: "320px" }}
              >
                {cargandoDetalle ? (
                  <div className="loading-state" role="status">
                    <span className="loading-spinner" />
                    <strong>Cargando seguimiento</strong>
                  </div>
                ) : errorDetalle ? (
                  <div className="detail-error" role="alert">
                    <strong>No fue posible cargar el detalle</strong>
                    <p>{errorDetalle}</p>
                  </div>
                ) : !detalle ? (
                  <div className="empty-state" style={{ minHeight: "240px" }}>
                    <h3>Selecciona una solicitud</h3>
                    <p>
                      Elige una solicitud de la lista para ver su línea de
                      tiempo, observaciones y documentos.
                    </p>
                  </div>
                ) : (
                  <>
                    <div className="tramite-card__top">
                      <span className="tramite-card__category">
                        {detalle.codigo_solicitud ||
                          `SOL-${solicitudSeleccionadaId}`}
                      </span>
                      <span className="demo-badge">
                        {etiquetaEstadoSolicitud(detalle.estado_actual)}
                      </span>
                    </div>

                    <h3>
                      {detalle.tramite ||
                        detalle.nombre_tramite ||
                        "Detalle de solicitud"}
                    </h3>

                    <div
                      className="detail-facts"
                      style={{ marginTop: "14px", marginBottom: "18px" }}
                    >
                      <div className="detail-fact">
                        <span>
                          <small>Fecha de registro</small>
                          <strong>
                            {formatearFecha(detalle.fecha_registro)}
                          </strong>
                        </span>
                      </div>
                      <div className="detail-fact">
                        <span>
                          <small>Fecha límite</small>
                          <strong>
                            {formatearFechaCorta(detalle.fecha_limite)}
                          </strong>
                        </span>
                      </div>
                    </div>

                    {cola && (
                      <div
                        className="inline-notice"
                        role="status"
                        aria-live="polite"
                        style={{
                          marginTop: 0,
                          marginBottom: "18px",
                          display: "flex",
                          flexDirection: "column",
                          alignItems: "flex-start",
                          gap: "4px",
                        }}
                      >
                        <strong style={{ fontSize: cola.activa ? "1.4rem" : "1rem" }}>
                          {cola.etiqueta}
                        </strong>
                        <span>{cola.mensaje}</span>
                        {cola.activa && (
                          <small>
                            El turno se calcula por orden de llegada entre las
                            solicitudes del mismo trámite que esperan atención.
                          </small>
                        )}
                      </div>
                    )}

                    {requiereAtencionCiudadana && (
                      <div
                        className="inline-notice"
                        role="status"
                        style={{ marginTop: 0, marginBottom: "18px" }}
                      >
                        <span>
                          Esta solicitud requiere tu atención (
                          {etiquetaEstadoSolicitud(detalle.estado_actual)}).
                          Revisa las observaciones en el historial.
                        </span>
                      </div>
                    )}

                    <div className="detail-section" style={{ paddingTop: "14px" }}>
                      <h3>Historial de estados</h3>

                      {historial.length === 0 ? (
                        <p className="detail-muted">
                          No hay movimientos registrados en el historial todavía.
                        </p>
                      ) : (
                        <ul className="requirement-list">
                          {historial.map((evento, idx) => (
                            <li key={evento.id_historial || idx}>
                              <span className="requirement-list__check">
                                •
                              </span>
                              <span>
                                <strong>
                                  {evento.estado_anterior
                                    ? `${etiquetaEstadoSolicitud(evento.estado_anterior)} → ${etiquetaEstadoSolicitud(evento.estado_nuevo)}`
                                    : etiquetaEstadoSolicitud(evento.estado_nuevo)}
                                </strong>
                                <small>
                                  {formatearFecha(evento.fecha_operacion)}
                                </small>
                                {evento.observacion && (
                                  <p>{evento.observacion}</p>
                                )}
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>

                    <div
                      className="detail-section"
                      style={{ borderBottom: 0, paddingBottom: 0 }}
                    >
                      <h3>Documentos presentados</h3>

                      {documentos.length === 0 ? (
                        <p className="detail-muted">
                          No hay documentos listados para esta solicitud.
                        </p>
                      ) : (
                        <ul className="requirement-list">
                          {documentos.map((doc, idx) => (
                            <li key={doc.id_documento || idx}>
                              <span className="requirement-list__check">✓</span>
                              <span>
                                <strong>
                                  {doc.nombre_archivo || `Documento ${idx + 1}`}
                                </strong>
                                <small>
                                  {etiquetaEstadoDocumento(doc.estado_revision)}
                                  {doc.url_descarga ? (
                                    <> · <a href={doc.url_descarga} target="_blank" rel="noreferrer">Ver documento</a></>
                                  ) : null}
                                </small>
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </>
                )}
              </section>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

export default SeguimientoPage;