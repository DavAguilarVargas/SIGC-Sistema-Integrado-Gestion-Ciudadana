import { useCallback, useEffect, useMemo, useState } from "react";
import {
  cancelarSolicitud,
  generarOrdenCobroCiudadano,
  listarOrdenesSolicitud,
  listarSolicitudes,
  obtenerSolicitud,
  registrarPagoCiudadano,
  subsanarSolicitud,
  subirDocumentoSolicitud,
} from "./ciudadano.api";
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

const ESTADOS_CANCELABLES = [
  "REGISTRADA",
  "OBSERVADA",
  "EN_CORRECCION",
  "PENDIENTE_PAGO",
];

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

  // Estados para órdenes de cobro y pasarela de pago ciudadana
  const [ordenesCobro, setOrdenesCobro] = useState([]);
  const [medioPago, setMedioPago] = useState("QR");
  const [referenciaPago, setReferenciaPago] = useState("");
  const [procesandoPago, setProcesandoPago] = useState(false);

  // Estados para subsanación y cancelación ciudadana
  const [textoSubsanacion, setTextoSubsanacion] = useState("");
  const [archivoSubsanacion, setArchivoSubsanacion] = useState(null);
  const [enviandoSubsanacion, setEnviandoSubsanacion] = useState(false);

  const [mostrarCancelar, setMostrarCancelar] = useState(false);
  const [motivoCancelacion, setMotivoCancelacion] = useState("");
  const [enviandoCancelacion, setEnviandoCancelacion] = useState(false);

  const [mensajeAccion, setMensajeAccion] = useState("");
  const [errorAccion, setErrorAccion] = useState("");

  function buscarSolicitud(event) {
    event.preventDefault();
    const codigo = busqueda.trim().toLowerCase();
    if (!codigo) return;

    const encontrada = solicitudes.find(
      (sol) => String(sol.codigo_solicitud || "").toLowerCase() === codigo
    );

    if (encontrada) {
      setSolicitudSeleccionadaId(encontrada.id_solicitud ?? encontrada.id);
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
          ? lista.find((item) =>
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
    setMensajeAccion("");
    setErrorAccion("");
    setTextoSubsanacion("");
    setArchivoSubsanacion(null);
    setMostrarCancelar(false);
    setMotivoCancelacion("");
    setReferenciaPago("");

    if (!solicitudSeleccionadaId) {
      setDetalle(null);
      setOrdenesCobro([]);
      return;
    }

    let cancelado = false;

    async function cargarDetalleYOrdenes() {
      setCargandoDetalle(true);
      setErrorDetalle("");

      try {
        const [data, ordenes] = await Promise.all([
          obtenerSolicitud(solicitudSeleccionadaId),
          listarOrdenesSolicitud(solicitudSeleccionadaId).catch(() => []),
        ]);
        if (!cancelado) {
          setDetalle(data?.solicitud || data || null);
          setOrdenesCobro(Array.isArray(ordenes) ? ordenes : []);
        }
      } catch (error) {
        if (!cancelado) {
          setErrorDetalle(
            error.response?.data?.message ||
              error.message ||
              "No fue posible cargar el detalle de la solicitud."
          );
        }
      } finally {
        if (!cancelado) {
          setCargandoDetalle(false);
        }
      }
    }

    cargarDetalleYOrdenes();
    return () => {
      cancelado = true;
    };
  }, [solicitudSeleccionadaId, recarga]);

  const solicitudesFiltradas = useMemo(() => {
    const termino = busqueda.trim().toLowerCase();
    return solicitudes.filter((sol) => {
      const coincideEstado =
        !filtroEstado || sol.estado_actual === filtroEstado;
      const coincideTexto =
        !termino ||
        String(sol.codigo_solicitud || "").toLowerCase().includes(termino) ||
        String(sol.tramite || sol.nombre_tramite || "")
          .toLowerCase()
          .includes(termino);
      return coincideEstado && coincideTexto;
    });
  }, [solicitudes, busqueda, filtroEstado]);

  const historial = Array.isArray(detalle?.historial) ? detalle.historial : [];
  const documentos = Array.isArray(detalle?.documentos)
    ? detalle.documentos
    : [];

  const ordenActiva = useMemo(() => {
    return (
      ordenesCobro.find((o) => o.estado === "PAGADA") ||
      ordenesCobro.find((o) => o.estado === "VIGENTE") ||
      ordenesCobro[0] ||
      null
    );
  }, [ordenesCobro]);

  const requiereAtencionCiudadana = ["OBSERVADA", "PENDIENTE_PAGO"].includes(
    detalle?.estado_actual
  );

  const ultimaObservacion = useMemo(() => {
    const obs = [...historial]
      .reverse()
      .find((h) => h.estado_nuevo === "OBSERVADA" && h.observacion);
    return obs?.observacion || "";
  }, [historial]);

  const constanciaFinalizacion = useMemo(() => {
    const fin = [...historial]
      .reverse()
      .find((h) => h.estado_nuevo === "FINALIZADA");
    return fin || null;
  }, [historial]);

  async function handleGenerarOrden() {
    setErrorAccion("");
    setMensajeAccion("");
    setProcesandoPago(true);

    try {
      const orden = await generarOrdenCobroCiudadano(solicitudSeleccionadaId);
      setMensajeAccion(
        `Orden de cobro ${orden.numero_orden} generada por Bs. ${Number(
          orden.importe
        ).toFixed(2)}. Selecciona un medio de pago para continuar.`
      );
      setRecarga((prev) => prev + 1);
    } catch (error) {
      setErrorAccion(
        error.response?.data?.message ||
          error.message ||
          "No se pudo generar la orden de cobro."
      );
    } finally {
      setProcesandoPago(false);
    }
  }

  async function handleProcesarPago(aprobar = true) {
    if (!ordenActiva) return;
    setErrorAccion("");
    setMensajeAccion("");
    setProcesandoPago(true);

    try {
      const pago = await registrarPagoCiudadano(ordenActiva.id_orden, {
        medio_pago: medioPago,
        referencia_externa: referenciaPago.trim(),
        aprobar,
      });

      setReferenciaPago("");
      setMensajeAccion(
        aprobar
          ? `Pago aprobado vía ${medioPago} (Ref: ${pago.referencia_externa}). Tu solicitud pasó a estado En emisión.`
          : `Intento de pago #${pago.numero_intento} registrado como RECHAZADO. Puedes volver a intentarlo.`
      );
      setRecarga((prev) => prev + 1);
    } catch (error) {
      setErrorAccion(
        error.response?.data?.message ||
          error.message ||
          "No se pudo procesar el intento de pago."
      );
    } finally {
      setProcesandoPago(false);
    }
  }

  async function handleSubsanar(event) {
    event.preventDefault();
    setErrorAccion("");
    setMensajeAccion("");

    const observacion = textoSubsanacion.trim();
    if (observacion.length < 10) {
      setErrorAccion(
        "Describe las correcciones realizadas con al menos 10 caracteres."
      );
      return;
    }

    setEnviandoSubsanacion(true);
    try {
      if (archivoSubsanacion instanceof File) {
        const fd = new FormData();
        fd.append("archivo", archivoSubsanacion);
        await subirDocumentoSolicitud(solicitudSeleccionadaId, fd);
      }

      await subsanarSolicitud(solicitudSeleccionadaId, { observacion });
      setTextoSubsanacion("");
      setArchivoSubsanacion(null);
      setMensajeAccion(
        "Subsanación registrada. Tu solicitud volvió a estado En revisión."
      );
      setRecarga((prev) => prev + 1);
    } catch (error) {
      setErrorAccion(
        error.response?.data?.message ||
          error.message ||
          "No se pudo enviar la subsanación."
      );
    } finally {
      setEnviandoSubsanacion(false);
    }
  }

  async function handleCancelar(event) {
    event.preventDefault();
    setErrorAccion("");
    setMensajeAccion("");

    const motivo = motivoCancelacion.trim();
    if (motivo.length < 10) {
      setErrorAccion(
        "Indica el motivo de la cancelación con al menos 10 caracteres."
      );
      return;
    }

    setEnviandoCancelacion(true);
    try {
      await cancelarSolicitud(solicitudSeleccionadaId, { motivo });
      setMostrarCancelar(false);
      setMotivoCancelacion("");
      setMensajeAccion("Tu solicitud fue cancelada correctamente.");
      setRecarga((prev) => prev + 1);
    } catch (error) {
      setErrorAccion(
        error.response?.data?.message ||
          error.message ||
          "No se pudo cancelar la solicitud."
      );
    } finally {
      setEnviandoCancelacion(false);
    }
  }

  return (
    <div className="app-shell">
      <main className="main-content">
        <div className="catalog-container" style={{ paddingTop: "24px" }}>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: "12px",
              marginBottom: "18px",
            }}
          >
            <div>
              <span className="section-eyebrow">SEGUIMIENTO CIUDADANO</span>
              <h1 style={{ margin: "4px 0" }}>Mis solicitudes y trámites</h1>
            </div>

            <div style={{ display: "flex", gap: "10px" }}>
              <button
                type="button"
                className="secondary-button"
                onClick={() => setRecarga((prev) => prev + 1)}
              >
                Actualizar
              </button>
              {onBack && (
                <button
                  type="button"
                  className="secondary-button"
                  onClick={onBack}
                >
                  ← Volver al catálogo
                </button>
              )}
            </div>
          </div>

          <form
            onSubmit={buscarSolicitud}
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: "10px",
              marginBottom: "18px",
            }}
          >
            <input
              type="text"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar por código (ej. SIGC-2026-...) o trámite"
              style={{ flex: "1 1 260px", padding: "10px 12px" }}
            />
            <select
              value={filtroEstado}
              onChange={(e) => setFiltroEstado(e.target.value)}
              style={{ padding: "10px 12px" }}
            >
              <option value="">Todos los estados</option>
              {Object.entries(ETIQUETAS_ESTADO_SOLICITUD).map(([val, lab]) => (
                <option key={val} value={val}>
                  {lab}
                </option>
              ))}
            </select>
            <button type="submit" className="primary-button">
              Buscar código
            </button>
          </form>

          {errorLista && (
            <div className="detail-error" role="alert">
              <strong>Error al cargar tus solicitudes</strong>
              <p>{errorLista}</p>
              <button
                type="button"
                className="secondary-button"
                onClick={() => setRecarga((prev) => prev + 1)}
              >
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

              <section className="tramite-card" style={{ minHeight: "320px" }}>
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

                    {mensajeAccion && (
                      <div
                        className="inline-notice"
                        role="status"
                        style={{
                          marginTop: 0,
                          marginBottom: "14px",
                          background: "#eef7f1",
                          borderColor: "#2d6a4f",
                        }}
                      >
                        <span>{mensajeAccion}</span>
                      </div>
                    )}

                    {errorAccion && (
                      <div
                        className="detail-error"
                        role="alert"
                        style={{ marginBottom: "14px" }}
                      >
                        <p>{errorAccion}</p>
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
                        </span>
                      </div>
                    )}

                    {(detalle.estado_actual === "PENDIENTE_PAGO" ||
                      ordenActiva) && (
                      <div
                        className="detail-section"
                        style={{
                          background: "#f8fafc",
                          border: "1px solid #cbd5e1",
                          borderRadius: "8px",
                          padding: "14px",
                          marginBottom: "16px",
                        }}
                      >
                        <h3 style={{ marginTop: 0 }}>
                          Orden de cobro y pago en línea
                        </h3>

                        {!ordenActiva ? (
                          <div>
                            <p style={{ margin: "6px 0 12px" }}>
                              Tu solicitud fue aprobada. Genera tu orden de
                              cobro oficial
                              {Number(detalle.costo) > 0
                                ? ` por Bs. ${Number(detalle.costo).toFixed(2)}`
                                : ""}{" "}
                              para proceder con el pago.
                            </p>
                            <button
                              type="button"
                              className="primary-button"
                              onClick={handleGenerarOrden}
                              disabled={procesandoPago}
                            >
                              {procesandoPago
                                ? "Generando orden..."
                                : "Generar orden de cobro"}
                            </button>
                          </div>
                        ) : (
                          <div>
                            <div
                              style={{
                                display: "flex",
                                justifyContent: "space-between",
                                flexWrap: "wrap",
                                gap: "8px",
                                marginBottom: "10px",
                              }}
                            >
                              <div>
                                <strong>Orden: {ordenActiva.numero_orden}</strong>
                                <div style={{ fontSize: "0.9rem" }}>
                                  Importe oficial:{" "}
                                  <strong>
                                    Bs. {Number(ordenActiva.importe).toFixed(2)}
                                  </strong>
                                </div>
                              </div>
                              <span className="demo-badge">
                                {ordenActiva.estado}
                              </span>
                            </div>

                            {ordenActiva.estado === "PAGADA" ? (
                              <p
                                style={{
                                  margin: "8px 0 0",
                                  color: "#1b4332",
                                  fontWeight: 600,
                                }}
                              >
                                ✓ Pago confirmado (
                                {ordenActiva.intentos_pago?.[0]
                                  ?.referencia_externa || "Comprobante registrado"}
                                ).
                              </p>
                            ) : (
                              <div style={{ marginTop: "10px" }}>
                                <div
                                  style={{
                                    display: "flex",
                                    flexWrap: "wrap",
                                    gap: "8px",
                                    marginBottom: "10px",
                                  }}
                                >
                                  <select
                                    value={medioPago}
                                    onChange={(e) =>
                                      setMedioPago(e.target.value)
                                    }
                                    style={{ padding: "8px" }}
                                    disabled={procesandoPago}
                                  >
                                    <option value="QR">Pago con QR</option>
                                    <option value="DIGITAL">
                                      Transferencia / Pago Digital
                                    </option>
                                    <option value="EFECTIVO">
                                      Ventanilla / Efectivo
                                    </option>
                                  </select>

                                  <input
                                    type="text"
                                    value={referenciaPago}
                                    onChange={(e) =>
                                      setReferenciaPago(e.target.value)
                                    }
                                    placeholder="Nro. comprobante o referencia (opcional)"
                                    style={{
                                      flex: "1 1 200px",
                                      padding: "8px",
                                    }}
                                    disabled={procesandoPago}
                                  />
                                </div>

                                <div
                                  style={{
                                    display: "flex",
                                    flexWrap: "wrap",
                                    gap: "8px",
                                  }}
                                >
                                  <button
                                    type="button"
                                    className="primary-button"
                                    onClick={() => handleProcesarPago(true)}
                                    disabled={procesandoPago}
                                  >
                                    {procesandoPago
                                      ? "Procesando..."
                                      : `Confirmar pago (${medioPago})`}
                                  </button>
                                  <button
                                    type="button"
                                    className="secondary-button"
                                    onClick={() => handleProcesarPago(false)}
                                    disabled={procesandoPago}
                                  >
                                    Simular rechazo
                                  </button>
                                </div>
                              </div>
                            )}

                            {Array.isArray(ordenActiva.intentos_pago) &&
                              ordenActiva.intentos_pago.length > 0 && (
                                <div style={{ marginTop: "12px" }}>
                                  <small style={{ fontWeight: 600 }}>
                                    Historial de intentos de pago (
                                    {ordenActiva.intentos_pago.length}):
                                  </small>
                                  <ul
                                    className="requirement-list"
                                    style={{ marginTop: "6px" }}
                                  >
                                    {ordenActiva.intentos_pago.map((int) => (
                                      <li key={int.id_pago}>
                                        <span className="requirement-list__check">
                                          •
                                        </span>
                                        <span>
                                          <strong>
                                            Intento #{int.numero_intento} —{" "}
                                            {int.estado_pago}
                                          </strong>
                                          <small>
                                            Ref: {int.referencia_externa} ·{" "}
                                            {int.resultado} ·{" "}
                                            {formatearFecha(int.fecha_intento)}
                                          </small>
                                        </span>
                                      </li>
                                    ))}
                                  </ul>
                                </div>
                              )}
                          </div>
                        )}
                      </div>
                    )}

                    {detalle.estado_actual === "FINALIZADA" &&
                      constanciaFinalizacion && (
                        <div
                          className="detail-section"
                          style={{
                            background: "#f4faf6",
                            border: "1px solid #b7e4c7",
                            borderRadius: "8px",
                            padding: "14px",
                            marginBottom: "16px",
                          }}
                        >
                          <h3 style={{ marginTop: 0 }}>
                            Resultado emitido por la institución
                          </h3>
                          <p style={{ margin: "6px 0" }}>
                            {constanciaFinalizacion.observacion}
                          </p>
                          <small>
                            Fecha de emisión:{" "}
                            {formatearFecha(
                              constanciaFinalizacion.fecha_operacion
                            )}
                          </small>
                        </div>
                      )}

                    {detalle.estado_actual === "OBSERVADA" && (
                      <form
                        onSubmit={handleSubsanar}
                        className="detail-section"
                        style={{
                          background: "#fffdf6",
                          border: "1px solid #e9c46a",
                          borderRadius: "8px",
                          padding: "14px",
                          marginBottom: "16px",
                        }}
                      >
                        <h3 style={{ marginTop: 0 }}>
                          Subsanar observación institucional
                        </h3>
                        {ultimaObservacion && (
                          <p style={{ margin: "6px 0 12px" }}>
                            <strong>Observación recibida:</strong>{" "}
                            {ultimaObservacion}
                          </p>
                        )}

                        <div style={{ marginBottom: "10px" }}>
                          <label
                            style={{
                              display: "block",
                              fontWeight: 600,
                              marginBottom: "4px",
                            }}
                          >
                            Adjuntar documento corregido (opcional, PDF/JPG/PNG
                            máx. 5 MB)
                          </label>
                          <input
                            type="file"
                            accept=".pdf,.jpg,.jpeg,.png"
                            onChange={(e) =>
                              setArchivoSubsanacion(
                                e.target.files?.[0] || null
                              )
                            }
                            disabled={enviandoSubsanacion}
                          />
                        </div>

                        <div style={{ marginBottom: "10px" }}>
                          <label
                            style={{
                              display: "block",
                              fontWeight: 600,
                              marginBottom: "4px",
                            }}
                          >
                            Detalle de la subsanación *
                          </label>
                          <textarea
                            rows={3}
                            maxLength={1000}
                            value={textoSubsanacion}
                            onChange={(e) =>
                              setTextoSubsanacion(e.target.value)
                            }
                            placeholder="Explica los documentos adjuntos o las correcciones realizadas..."
                            style={{ width: "100%", padding: "8px" }}
                            disabled={enviandoSubsanacion}
                            required
                          />
                        </div>

                        <button
                          type="submit"
                          className="primary-button"
                          disabled={enviandoSubsanacion}
                        >
                          {enviandoSubsanacion
                            ? "Enviando subsanación..."
                            : "Enviar subsanación a revisión"}
                        </button>
                      </form>
                    )}

                    <div
                      className="detail-section"
                      style={{ paddingTop: "14px" }}
                    >
                      <h3>Historial de estados</h3>

                      {historial.length === 0 ? (
                        <p className="detail-muted">
                          No hay movimientos registrados en el historial todavía.
                        </p>
                      ) : (
                        <ul className="requirement-list">
                          {historial.map((evento, idx) => (
                            <li key={evento.id_historial || idx}>
                              <span className="requirement-list__check">•</span>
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
                      style={{
                        borderBottom: ESTADOS_CANCELABLES.includes(
                          detalle.estado_actual
                        )
                          ? undefined
                          : 0,
                        paddingBottom: ESTADOS_CANCELABLES.includes(
                          detalle.estado_actual
                        )
                          ? "16px"
                          : 0,
                      }}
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
                                    <>
                                      {" "}
                                      ·{" "}
                                      <a
                                        href={doc.url_descarga}
                                        target="_blank"
                                        rel="noreferrer"
                                      >
                                        Ver documento
                                      </a>
                                    </>
                                  ) : null}
                                </small>
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>

                    {ESTADOS_CANCELABLES.includes(detalle.estado_actual) && (
                      <div
                        className="detail-section"
                        style={{ borderBottom: 0, paddingBottom: 0 }}
                      >
                        {!mostrarCancelar ? (
                          <button
                            type="button"
                            className="secondary-button"
                            onClick={() => setMostrarCancelar(true)}
                          >
                            Cancelar solicitud
                          </button>
                        ) : (
                          <form onSubmit={handleCancelar}>
                            <label
                              style={{
                                display: "block",
                                fontWeight: 600,
                                marginBottom: "6px",
                              }}
                            >
                              Motivo de cancelación *
                            </label>
                            <textarea
                              rows={2}
                              maxLength={1000}
                              value={motivoCancelacion}
                              onChange={(e) =>
                                setMotivoCancelacion(e.target.value)
                              }
                              placeholder="Indica por qué deseas desistir de esta solicitud..."
                              style={{
                                width: "100%",
                                padding: "8px",
                                marginBottom: "8px",
                              }}
                              disabled={enviandoCancelacion}
                              required
                            />
                            <div style={{ display: "flex", gap: "8px" }}>
                              <button
                                type="submit"
                                className="primary-button"
                                disabled={enviandoCancelacion}
                              >
                                {enviandoCancelacion
                                  ? "Cancelando..."
                                  : "Confirmar cancelación"}
                              </button>
                              <button
                                type="button"
                                className="secondary-button"
                                onClick={() => setMostrarCancelar(false)}
                                disabled={enviandoCancelacion}
                              >
                                Volver
                              </button>
                            </div>
                          </form>
                        )}
                      </div>
                    )}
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