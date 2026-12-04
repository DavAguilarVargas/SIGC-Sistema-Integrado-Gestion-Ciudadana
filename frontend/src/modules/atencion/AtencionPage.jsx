import { Component, useEffect, useState } from "react";
import BandejaSolicitudes from "./components/BandejaSolicitudes";
import FiltrosSolicitudes from "./components/FiltrosSolicitudes";
import ReportesGestion from "./components/ReportesGestion";
import {
  aprobarSolicitud,
  asignarSolicitud,
  finalizarSolicitud,
  listarControlesSupervision,
  listarFuncionariosAsignables,
  listarSolicitudes,
  observarSolicitud,
  obtenerIndicadoresSupervision,
  rechazarSolicitud,
  registrarControlSupervision,
  listarAuditoria,
  emitirOrdenCobro,
  listarOrdenesCobro,
  registrarIntentoPago,
  obtenerReporteGestion,
} from "./services/atencion.service";
import "./AtencionPage.css";

const LIMITE_PAGINA = 20;

const FILTROS_INICIALES = {
  estado: "",
  vencidas: false,
};

const TIPOS_HALLAZGO = [
  { value: "SEGUIMIENTO_PREVENTIVO", label: "Seguimiento preventivo" },
  { value: "RETRASO_PLAZO", label: "Retraso de plazo" },
  { value: "OBSERVACION_DOCUMENTAL", label: "Observación documental" },
  { value: "INCUMPLIMIENTO_NORMATIVO", label: "Incumplimiento normativo" },
  { value: "OTRO_HALLAZGO", label: "Otro hallazgo" },
];

const CONFIG_ACCION = {
  asignar: {
    titulo: "Asignar solicitud",
    descripcion:
      "Selecciona el funcionario habilitado de tu institución para atender esta solicitud.",
    boton: "Confirmar asignación",
  },
  observar: {
    titulo: "Observar solicitud",
    descripcion:
      "Describe con claridad las correcciones que debe realizar el ciudadano (mínimo 10 caracteres).",
    etiqueta: "Descripción de la observación *",
    placeholder: "Indica qué documento o dato debe subsanar el ciudadano...",
    boton: "Registrar observación",
  },
  aprobar: {
    titulo: "Aprobar solicitud",
    descripcion:
      "La solicitud pasará a estado pendiente de pago o en emisión según corresponda al trámite.",
    etiqueta: "Resultado u observación (opcional)",
    placeholder:
      "Comentario opcional sobre la aprobación (si escribes algo, mínimo 10 caracteres)...",
    boton: "Confirmar aprobación",
  },
  rechazar: {
    titulo: "Rechazar solicitud",
    descripcion:
      "El rechazo es definitivo y exige una justificación registrada (mínimo 10 caracteres).",
    etiqueta: "Justificación del rechazo *",
    placeholder: "Detalla el motivo normativo o documental del rechazo...",
    boton: "Confirmar rechazo",
  },
  finalizar: {
    titulo: "Emitir resultado y finalizar trámite",
    descripcion:
      "Registra la constancia, código de certificado o detalle del resultado emitido para cerrar la solicitud (mínimo 10 caracteres).",
    etiqueta: "Detalle del resultado emitido *",
    placeholder:
      "Ej. Certificado Nro. CERT-2026-00412 emitido y disponible para el ciudadano...",
    boton: "Emitir y finalizar",
  },
  control: {
    titulo: "Registrar control de supervisión",
    descripcion:
      "Registra un hallazgo o seguimiento inmutable sobre el trámite (RN-14). Esta acción no altera el estado actual de la solicitud.",
    etiqueta: "Descripción del hallazgo o control *",
    placeholder:
      "Detalla la observación de supervisión, verificación de plazos o seguimiento preventivo...",
    boton: "Registrar control",
  },
};

class ErrorBoundaryAtencion extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  render() {
    if (this.state.error) {
      return (
        <div className="atencion-state atencion-state--error" role="alert">
          <span className="atencion-state__icon">!</span>
          <strong>Error al renderizar la vista de atención</strong>
          <p>{this.state.error?.message || "Error inesperado en la UI."}</p>
        </div>
      );
    }
    return this.props.children;
  }
}

function extraerMensajeError(err, fallback) {
  return err?.response?.data?.message || err?.message || fallback;
}

function formatearDetalleAuditoria(detalleTexto) {
  if (!detalleTexto) return "—";
  try {
    const obj =
      typeof detalleTexto === "string" ? JSON.parse(detalleTexto) : detalleTexto;
    if (obj && typeof obj === "object") {
      return Object.entries(obj)
        .map(([k, v]) => `${k}: ${typeof v === "object" ? JSON.stringify(v) : v}`)
        .join(" · ");
    }
    return String(detalleTexto);
  } catch {
    return String(detalleTexto);
  }
}

function AtencionContenido({
  permisos = [],
  rol = "",
  modoSupervision = false,
}) {
  const [filtros, setFiltros] = useState(FILTROS_INICIALES);
  const [filtrosAplicados, setFiltrosAplicados] = useState(FILTROS_INICIALES);

  const [pagina, setPagina] = useState(1);
  const [recarga, setRecarga] = useState(0);

  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [alcance, setAlcance] = useState("");
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");

  const [accionActiva, setAccionActiva] = useState(null);
  const [textoAccion, setTextoAccion] = useState("");
  const [tipoHallazgo, setTipoHallazgo] = useState("SEGUIMIENTO_PREVENTIVO");
  const [estadoControl, setEstadoControl] = useState("ABIERTO");
  const [funcionarios, setFuncionarios] = useState([]);
  const [cargandoFuncionarios, setCargandoFuncionarios] = useState(false);
  const [idFuncionarioDestino, setIdFuncionarioDestino] = useState("");
  const [enviandoAccion, setEnviandoAccion] = useState(false);
  const [errorAccion, setErrorAccion] = useState("");
  const [mensajeExito, setMensajeExito] = useState("");

  const [indicadores, setIndicadores] = useState(null);
  const [cargandoIndicadores, setCargandoIndicadores] = useState(false);

  const [controlesSupervision, setControlesSupervision] = useState([]);
  const [cargandoControles, setCargandoControles] = useState(false);

  const [registrosAuditoria, setRegistrosAuditoria] = useState([]);
  const [cargandoAuditoria, setCargandoAuditoria] = useState(false);

  const [ordenesCobro, setOrdenesCobro] = useState([]);
  const [cargandoOrdenes, setCargandoOrdenes] = useState(false);
  const [solicitudOrdenId, setSolicitudOrdenId] = useState("");
  const [importeOrden, setImporteOrden] = useState("");
  const [medioPagoPorOrden, setMedioPagoPorOrden] = useState({});
  const [referenciaPorOrden, setReferenciaPorOrden] = useState({});
  const [procesandoCobro, setProcesandoCobro] = useState(false);

  const [reporteGestion, setReporteGestion] = useState(null);
  const [cargandoReporte, setCargandoReporte] = useState(false);
  const [estadoReporteFiltro, setEstadoReporteFiltro] = useState("");

  const listaPermisos = Array.isArray(permisos)
    ? permisos.map((p) => (typeof p === "string" ? p : p?.nombre))
    : [];

  const puedeSupervisar =
    Boolean(modoSupervision) ||
    String(rol).toUpperCase() === "SUPERVISOR_INSTITUCIONAL" ||
    listaPermisos.includes("CONTROL_TRAMITE_REGISTRAR") ||
    listaPermisos.includes("GESTION_SUPERVISAR") ||
    Boolean(indicadores?.resumen);

  useEffect(() => {
    const controller = new AbortController();
    setCargandoOrdenes(true);

    listarOrdenesCobro({}, controller.signal)
      .then((data) => {
        const lista = Array.isArray(data) ? data : [];
        setOrdenesCobro(lista);
      })
      .catch((err) => {
        if (err?.name === "CanceledError" || err?.code === "ERR_CANCELED") {
          return;
        }
        setOrdenesCobro([]);
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setCargandoOrdenes(false);
        }
      });

    return () => controller.abort();
  }, [recarga]);

  useEffect(() => {
    const controller = new AbortController();
    setCargandoReporte(true);

    obtenerReporteGestion(
      estadoReporteFiltro ? { estado: estadoReporteFiltro } : {},
      controller.signal
    )
      .then((data) => {
        setReporteGestion(data || null);
      })
      .catch((err) => {
        if (err?.name === "CanceledError" || err?.code === "ERR_CANCELED") {
          return;
        }
        setReporteGestion(null);
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setCargandoReporte(false);
        }
      });

    return () => controller.abort();
  }, [estadoReporteFiltro, recarga]);

  useEffect(() => {
    const controller = new AbortController();
    setCargandoControles(true);

    listarControlesSupervision({ limite: 20 }, controller.signal)
      .then((data) => {
        setControlesSupervision(Array.isArray(data) ? data : []);
      })
      .catch((err) => {
        if (err?.name === "CanceledError" || err?.code === "ERR_CANCELED") {
          return;
        }
        setControlesSupervision([]);
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setCargandoControles(false);
        }
      });

    return () => controller.abort();
  }, [recarga]);

  async function handleEmitirOrden(e) {
    e.preventDefault();
    setErrorAccion("");
    setMensajeExito("");

    const idSol = Number(solicitudOrdenId || items[0]?.id_solicitud || 0);
    const monto = importeOrden !== "" ? Number(importeOrden) : undefined;

    if (!idSol) {
      setErrorAccion("Selecciona una solicitud en estado PENDIENTE_PAGO.");
      return;
    }

    setProcesandoCobro(true);
    try {
      const ordenCreada = await emitirOrdenCobro({
        id_solicitud: idSol,
        ...(monto !== undefined ? { importe: monto } : {}),
      });
      setImporteOrden("");
      setSolicitudOrdenId("");
      setMensajeExito(
        `Orden ${ordenCreada.numero_orden} emitida por Bs. ${Number(
          ordenCreada.importe
        ).toFixed(2)}.`
      );
      setRecarga((prev) => prev + 1);
    } catch (err) {
      setErrorAccion(
        extraerMensajeError(err, "No se pudo emitir la orden de cobro.")
      );
    } finally {
      setProcesandoCobro(false);
    }
  }

  async function handleRegistrarPagoOrden(orden, aprobar = true) {
    setErrorAccion("");
    setMensajeExito("");
    setProcesandoCobro(true);

    const medioPago = medioPagoPorOrden[orden.id_orden] || "QR";
    const referenciaExterna = (referenciaPorOrden[orden.id_orden] || "").trim();

    try {
      const pagoReg = await registrarIntentoPago(orden.id_orden, {
        medio_pago: medioPago,
        referencia_externa: referenciaExterna,
        importe_intentado: Number(orden.importe),
        aprobar,
      });

      setReferenciaPorOrden((prev) => ({ ...prev, [orden.id_orden]: "" }));
      setMensajeExito(
        aprobar
          ? `Pago aprobado vía ${medioPago} (Ref: ${pagoReg.referencia_externa}). Orden ${orden.numero_orden} marcada como PAGADA.`
          : `Intento de pago registrado como RECHAZADO vía ${medioPago} (Intento #${pagoReg.numero_intento}).`
      );
      setRecarga((prev) => prev + 1);
    } catch (err) {
      setErrorAccion(
        extraerMensajeError(err, "No se pudo registrar el pago.")
      );
    } finally {
      setProcesandoCobro(false);
    }
  }

  useEffect(() => {
    const controller = new AbortController();
    setCargandoAuditoria(true);

    listarAuditoria({ limite: 15 }, controller.signal)
      .then((data) => {
        setRegistrosAuditoria(Array.isArray(data?.items) ? data.items : []);
      })
      .catch((err) => {
        if (err?.name === "CanceledError" || err?.code === "ERR_CANCELED") {
          return;
        }
        setRegistrosAuditoria([]);
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setCargandoAuditoria(false);
        }
      });

    return () => controller.abort();
  }, [recarga]);

  useEffect(() => {
    const controller = new AbortController();
    setCargandoIndicadores(true);

    obtenerIndicadoresSupervision(controller.signal)
      .then((data) => {
        setIndicadores(data || null);
      })
      .catch((err) => {
        if (err?.name === "CanceledError" || err?.code === "ERR_CANCELED") {
          return;
        }
        setIndicadores(null);
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setCargandoIndicadores(false);
        }
      });

    return () => controller.abort();
  }, [recarga]);

  useEffect(() => {
    const controller = new AbortController();
    setCargando(true);
    setError("");

    listarSolicitudes({
      estado: filtrosAplicados.estado,
      vencidas: filtrosAplicados.vencidas,
      limite: LIMITE_PAGINA,
      desplazamiento: (pagina - 1) * LIMITE_PAGINA,
      signal: controller.signal,
    })
      .then((data) => {
        const lista = Array.isArray(data?.items)
          ? data.items
          : Array.isArray(data)
            ? data
            : [];
        setItems(lista);
        setTotal(Number(data?.paginacion?.total ?? lista.length));
        setAlcance(data?.alcance || "");
      })
      .catch((err) => {
        if (err?.name === "CanceledError" || err?.code === "ERR_CANCELED") {
          return;
        }
        setError(
          extraerMensajeError(
            err,
            "No fue posible consultar la bandeja de solicitudes."
          )
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setCargando(false);
        }
      });

    return () => controller.abort();
  }, [filtrosAplicados, pagina, recarga]);

  function buscarConFiltros() {
    setPagina(1);
    setFiltrosAplicados({ ...filtros });
  }

  function limpiarFiltros() {
    setFiltros(FILTROS_INICIALES);
    setPagina(1);
    setFiltrosAplicados(FILTROS_INICIALES);
  }

  async function abrirAccion(solicitud, tipo) {
    if (!solicitud || !tipo) return;
    setAccionActiva({ solicitud, tipo });
    setTextoAccion("");
    setErrorAccion("");
    setIdFuncionarioDestino("");
    setTipoHallazgo("SEGUIMIENTO_PREVENTIVO");
    setEstadoControl("ABIERTO");

    if (tipo === "asignar") {
      setCargandoFuncionarios(true);
      try {
        const lista = await listarFuncionariosAsignables();
        setFuncionarios(lista);
        if (lista.length > 0) {
          setIdFuncionarioDestino(String(lista[0].id_funcionario));
        }
      } catch (err) {
        setErrorAccion(
          extraerMensajeError(
            err,
            "No fue posible obtener los funcionarios asignables."
          )
        );
      } finally {
        setCargandoFuncionarios(false);
      }
    }
  }

  function cerrarModal() {
    if (enviandoAccion) return;
    setAccionActiva(null);
    setTextoAccion("");
    setErrorAccion("");
  }

  async function confirmarAccion(event) {
    event.preventDefault();
    if (!accionActiva) return;

    const { solicitud, tipo } = accionActiva;
    const texto = textoAccion.trim();

    if (tipo === "asignar" && !idFuncionarioDestino) {
      setErrorAccion("Selecciona un funcionario habilitado.");
      return;
    }

    if (
      (tipo === "observar" ||
        tipo === "rechazar" ||
        tipo === "finalizar" ||
        tipo === "control") &&
      texto.length < 10
    ) {
      setErrorAccion("El texto debe tener al menos 10 caracteres.");
      return;
    }

    if (tipo === "aprobar" && texto.length > 0 && texto.length < 10) {
      setErrorAccion(
        "Si ingresas un comentario opcional, debe tener al menos 10 caracteres."
      );
      return;
    }

    setEnviandoAccion(true);
    setErrorAccion("");

    try {
      if (tipo === "asignar") {
        await asignarSolicitud(solicitud.id_solicitud, {
          idFuncionario: idFuncionarioDestino,
          motivo: texto,
        });
        setMensajeExito(
          `Asignación registrada para ${solicitud.codigo_solicitud}.`
        );
      } else if (tipo === "observar") {
        await observarSolicitud(solicitud.id_solicitud, texto);
        setMensajeExito(
          `Solicitud ${solicitud.codigo_solicitud} marcada como OBSERVADA.`
        );
      } else if (tipo === "aprobar") {
        const res = await aprobarSolicitud(solicitud.id_solicitud, texto);
        setMensajeExito(
          `Solicitud ${solicitud.codigo_solicitud} aprobada (${res?.estado_nuevo || "actualizada"}).`
        );
      } else if (tipo === "rechazar") {
        await rechazarSolicitud(solicitud.id_solicitud, texto);
        setMensajeExito(
          `Solicitud ${solicitud.codigo_solicitud} marcada como RECHAZADA.`
        );
      } else if (tipo === "finalizar") {
        await finalizarSolicitud(solicitud.id_solicitud, texto);
        setMensajeExito(
          `Solicitud ${solicitud.codigo_solicitud} finalizada y notificada al ciudadano.`
        );
      } else if (tipo === "control") {
        await registrarControlSupervision(solicitud.id_solicitud, {
          tipo_hallazgo: tipoHallazgo,
          descripcion: texto,
          estado: estadoControl,
        });
        setMensajeExito(
          `Control de supervisión registrado para ${solicitud.codigo_solicitud} (estado del trámite sin cambios).`
        );
      }

      setAccionActiva(null);
      setTextoAccion("");
      setRecarga((actual) => actual + 1);
    } catch (err) {
      setErrorAccion(
        extraerMensajeError(err, "No se pudo completar la operación.")
      );
    } finally {
      setEnviandoAccion(false);
    }
  }

  const totalPaginas = Math.max(1, Math.ceil(total / LIMITE_PAGINA));
  const configModal = accionActiva ? CONFIG_ACCION[accionActiva.tipo] : null;
  const esReasignacion = Boolean(
    accionActiva?.solicitud?.funcionario_asignado
  );

  return (
    <div className="atencion-module">
      <header className="atencion-header">
        <div>
          <span className="atencion-eyebrow">GESTIÓN INSTITUCIONAL</span>
          <h1>
            {modoSupervision ? "Supervisión y control" : "Bandeja de atención"}
          </h1>
          <p>
            Consulta las solicitudes disponibles para tu contexto institucional y
            revisa su estado de atención.
          </p>
        </div>

        <button
          className="atencion-button atencion-button--light"
          type="button"
          onClick={() => {
            setMensajeExito("");
            setErrorAccion("");
            setRecarga((actual) => actual + 1);
          }}
        >
          ↻ Actualizar
        </button>
      </header>

      {mensajeExito && (
        <div className="atencion-banner-success" role="status">
          <span>{mensajeExito}</span>
          <button
            type="button"
            onClick={() => setMensajeExito("")}
            aria-label="Cerrar aviso"
          >
            ✕
          </button>
        </div>
      )}

      {!cargandoIndicadores && indicadores?.resumen && (
        <section className="atencion-kpis" aria-label="Indicadores de supervisión">
          <div className="atencion-kpis__grid">
            <article className="atencion-kpi-card">
              <span>Total solicitudes</span>
              <strong>{indicadores.resumen.total_solicitudes}</strong>
            </article>
            <article className="atencion-kpi-card">
              <span>En revisión</span>
              <strong>{indicadores.resumen.en_revision}</strong>
            </article>
            <article className="atencion-kpi-card">
              <span>Observadas / Corrección</span>
              <strong>{indicadores.resumen.observadas_o_correccion}</strong>
            </article>
            <article className="atencion-kpi-card">
              <span>Aprobadas / En curso</span>
              <strong>{indicadores.resumen.aprobadas_en_curso}</strong>
            </article>
            <article className="atencion-kpi-card atencion-kpi-card--alert">
              <span>Vencidas</span>
              <strong>{indicadores.resumen.vencidas}</strong>
            </article>
          </div>

          {Array.isArray(indicadores.carga_funcionarios) &&
            indicadores.carga_funcionarios.length > 0 && (
              <div className="atencion-kpis__load">
                <span className="atencion-kpis__load-title">
                  Carga activa por funcionario ({indicadores.alcance}):
                </span>
                <div className="atencion-kpis__chips">
                  {indicadores.carga_funcionarios.map((f) => (
                    <span key={f.id_funcionario} className="atencion-kpi-chip">
                      {f.nombre_usuario}:{" "}
                      <strong>{f.asignaciones_activas}</strong>
                    </span>
                  ))}
                </div>
              </div>
            )}
        </section>
      )}

      <FiltrosSolicitudes
        filtros={filtros}
        onChange={setFiltros}
        onBuscar={buscarConFiltros}
        onLimpiar={limpiarFiltros}
      />

      <BandejaSolicitudes
        items={items}
        cargando={cargando}
        error={error}
        alcance={alcance}
        pagina={pagina}
        totalPaginas={totalPaginas}
        total={total}
        puedeSupervisar={puedeSupervisar}
        onAnterior={() => setPagina((actual) => Math.max(1, actual - 1))}
        onSiguiente={() =>
          setPagina((actual) => Math.min(totalPaginas, actual + 1))
        }
        onReintentar={() => setRecarga((actual) => actual + 1)}
        onAbrirAccion={abrirAccion}
      />

      <ReportesGestion
        reporte={reporteGestion}
        cargando={cargandoReporte}
        estadoFiltro={estadoReporteFiltro}
        onChangeEstadoFiltro={setEstadoReporteFiltro}
        onActualizar={() => setRecarga((actual) => actual + 1)}
      />

      {puedeSupervisar && !cargandoControles && (
        <section
          className="atencion-auditoria"
          aria-label="Controles de supervisión registrados"
        >
          <div className="atencion-auditoria__header">
            <h3>Controles de supervisión registrados (CU-18)</h3>
            <span>
              {controlesSupervision.length}{" "}
              {controlesSupervision.length === 1
                ? "control inmutable"
                : "controles inmutables"}
            </span>
          </div>

          {controlesSupervision.length === 0 ? (
            <p className="atencion-cobros__empty">
              Aún no se han registrado controles de supervisión. Usa el botón
              &ldquo;Control&rdquo; en cualquier solicitud para dejar un
              hallazgo inmutable (RN-14).
            </p>
          ) : (
            <div className="atencion-auditoria__table-wrap">
              <table className="atencion-auditoria__table">
                <thead>
                  <tr>
                    <th>Fecha</th>
                    <th>Solicitud</th>
                    <th>Tipo de hallazgo</th>
                    <th>Descripción</th>
                    <th>Supervisor</th>
                    <th>Estado</th>
                  </tr>
                </thead>
                <tbody>
                  {controlesSupervision.map((ctrl) => (
                    <tr key={ctrl.id_control}>
                      <td>
                        {ctrl.fecha_control
                          ? new Date(ctrl.fecha_control).toLocaleString("es-BO")
                          : "—"}
                      </td>
                      <td>
                        <strong>{ctrl.codigo_solicitud}</strong>
                        <div className="atencion-cobros__sub">
                          {ctrl.tramite}
                        </div>
                      </td>
                      <td>
                        <span className="atencion-auditoria__badge">
                          {ctrl.tipo_hallazgo}
                        </span>
                      </td>
                      <td className="atencion-auditoria__detalle">
                        {ctrl.descripcion}
                      </td>
                      <td>{ctrl.supervisor}</td>
                      <td>{ctrl.estado}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      <section
        className="atencion-cobros"
        aria-label="Órdenes de cobro y pagos"
      >
        <div className="atencion-cobros__header">
          <div>
            <h3>Órdenes de cobro y pagos</h3>
            <span>
              Emite órdenes y registra pagos por QR, Digital o Efectivo
            </span>
          </div>

          <form className="atencion-cobros__form" onSubmit={handleEmitirOrden}>
            <select
              value={solicitudOrdenId || items[0]?.id_solicitud || ""}
              onChange={(e) => setSolicitudOrdenId(e.target.value)}
              disabled={procesandoCobro || items.length === 0}
            >
              {items.length === 0 ? (
                <option value="">Sin solicitudes disponibles</option>
              ) : (
                items.map((sol) => (
                  <option key={sol.id_solicitud} value={sol.id_solicitud}>
                    {sol.codigo_solicitud} — {sol.estado_actual}
                  </option>
                ))
              )}
            </select>

            <input
              type="number"
              step="0.01"
              min="0.01"
              placeholder="Importe (Bs.)"
              value={importeOrden}
              onChange={(e) => setImporteOrden(e.target.value)}
              disabled={procesandoCobro}
            />

            <button
              type="submit"
              className="atencion-cobros__btn atencion-cobros__btn--primary"
              disabled={procesandoCobro || items.length === 0}
            >
              Emitir orden
            </button>
          </form>
        </div>

        {errorAccion && !accionActiva && (
          <p className="atencion-cobros__empty" style={{ color: "var(--color-error)" }}>
            {errorAccion}
          </p>
        )}

        {cargandoOrdenes ? (
          <p className="atencion-cobros__empty">Cargando órdenes de cobro...</p>
        ) : ordenesCobro.length === 0 ? (
          <p className="atencion-cobros__empty">
            No hay órdenes de cobro registradas todavía. Emite una arriba para
            probar el flujo.
          </p>
        ) : (
          <div className="atencion-auditoria__table-wrap">
            <table className="atencion-auditoria__table">
              <thead>
                <tr>
                  <th>Orden</th>
                  <th>Solicitud</th>
                  <th>Importe</th>
                  <th>Estado orden</th>
                  <th>Medio y referencia</th>
                  <th>Acciones de pago</th>
                </tr>
              </thead>
              <tbody>
                {ordenesCobro.map((orden) => {
                  const medioActual = medioPagoPorOrden[orden.id_orden] || "QR";
                  const intentos = Array.isArray(orden.intentos_pago)
                    ? orden.intentos_pago
                    : [];

                  return (
                    <tr key={orden.id_orden}>
                      <td>
                        <strong>{orden.numero_orden}</strong>
                        <div className="atencion-cobros__sub">
                          Intentos: {intentos.length}
                        </div>
                      </td>
                      <td>
                        {orden.codigo_solicitud}
                        <div className="atencion-cobros__sub">
                          {orden.estado_solicitud}
                        </div>
                      </td>
                      <td>Bs. {Number(orden.importe).toFixed(2)}</td>
                      <td>
                        <span className="atencion-auditoria__badge">
                          {orden.estado}
                        </span>
                      </td>
                      <td>
                        {orden.estado === "PAGADA" ? (
                          <span className="atencion-cobros__sub">
                            {intentos[0]?.referencia_externa || "Confirmado"} ·{" "}
                            {intentos[0]?.resultado || ""}
                          </span>
                        ) : orden.estado === "VIGENTE" ? (
                          <div className="atencion-cobros__controls">
                            <select
                              value={medioActual}
                              onChange={(e) =>
                                setMedioPagoPorOrden((prev) => ({
                                  ...prev,
                                  [orden.id_orden]: e.target.value,
                                }))
                              }
                              disabled={procesandoCobro}
                            >
                              <option value="QR">QR</option>
                              <option value="DIGITAL">Digital</option>
                              <option value="EFECTIVO">Efectivo</option>
                            </select>

                            <input
                              type="text"
                              placeholder={
                                medioActual === "QR"
                                  ? "Ref. QR (opcional)"
                                  : medioActual === "DIGITAL"
                                  ? "Nro. transacción / ref."
                                  : "Nro. recibo caja"
                              }
                              value={referenciaPorOrden[orden.id_orden] || ""}
                              onChange={(e) =>
                                setReferenciaPorOrden((prev) => ({
                                  ...prev,
                                  [orden.id_orden]: e.target.value,
                                }))
                              }
                              disabled={procesandoCobro}
                            />
                          </div>
                        ) : (
                          <span className="atencion-cobros__sub">
                            {intentos[0]?.resultado || "Sin movimientos"}
                          </span>
                        )}
                      </td>
                      <td>
                        {orden.estado === "PAGADA" ? (
                          <span className="atencion-cobros__pagada">
                            Pagada
                          </span>
                        ) : orden.estado === "VIGENTE" ? (
                          <div className="atencion-cobros__actions">
                            <button
                              type="button"
                              className="atencion-cobros__btn atencion-cobros__btn--aprobar"
                              onClick={() =>
                                handleRegistrarPagoOrden(orden, true)
                              }
                              disabled={procesandoCobro}
                            >
                              Confirmar ({medioActual})
                            </button>
                            <button
                              type="button"
                              className="atencion-cobros__btn atencion-cobros__btn--rechazar"
                              onClick={() =>
                                handleRegistrarPagoOrden(orden, false)
                              }
                              disabled={procesandoCobro}
                            >
                              Rechazar
                            </button>
                          </div>
                        ) : (
                          <span className="atencion-cobros__sub">
                            {orden.estado}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {!cargandoAuditoria && registrosAuditoria.length > 0 && (
        <section className="atencion-auditoria" aria-label="Bitácora de auditoría">
          <div className="atencion-auditoria__header">
            <h3>Bitácora de auditoría reciente</h3>
            <span>Últimos {registrosAuditoria.length} eventos registrados</span>
          </div>

          <div className="atencion-auditoria__table-wrap">
            <table className="atencion-auditoria__table">
              <thead>
                <tr>
                  <th>Fecha y hora</th>
                  <th>Usuario</th>
                  <th>Operación</th>
                  <th>Entidad</th>
                  <th>Detalle</th>
                </tr>
              </thead>
              <tbody>
                {registrosAuditoria.map((reg) => (
                  <tr key={reg.id_auditoria}>
                    <td>
                      {reg.fecha_hora
                        ? new Date(reg.fecha_hora).toLocaleString("es-BO")
                        : "—"}
                    </td>
                    <td>{reg.nombre_usuario || `ID #${reg.id_usuario}`}</td>
                    <td>
                      <span className="atencion-auditoria__badge">
                        {reg.operacion}
                      </span>
                    </td>
                    <td>
                      {reg.entidad_afectada} #{reg.id_elemento_afectado}
                    </td>
                    <td className="atencion-auditoria__detalle">
                      {formatearDetalleAuditoria(reg.detalle)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {accionActiva && configModal && (
        <div
          className="atencion-modal-backdrop"
          role="dialog"
          aria-modal="true"
        >
          <div className="atencion-modal">
            <div className="atencion-modal__header">
              <div>
                <span className="atencion-eyebrow">
                  {accionActiva.solicitud.codigo_solicitud}
                </span>
                <h3>
                  {accionActiva.tipo === "asignar"
                    ? esReasignacion
                      ? "Reasignar solicitud"
                      : "Asignar solicitud"
                    : configModal.titulo}
                </h3>
              </div>
              <button
                type="button"
                className="atencion-modal__close"
                onClick={cerrarModal}
                disabled={enviandoAccion}
              >
                ✕
              </button>
            </div>

            <p className="atencion-modal__description">
              {configModal.descripcion}
            </p>

            <form className="atencion-modal__form" onSubmit={confirmarAccion}>
              {accionActiva.tipo === "asignar" ? (
                <>
                  <label className="atencion-modal__field">
                    <span>Funcionario destino *</span>
                    {cargandoFuncionarios ? (
                      <p>Cargando funcionarios disponibles...</p>
                    ) : (
                      <select
                        value={idFuncionarioDestino}
                        onChange={(e) =>
                          setIdFuncionarioDestino(e.target.value)
                        }
                        disabled={enviandoAccion || funcionarios.length === 0}
                        required
                      >
                        {funcionarios.length === 0 ? (
                          <option value="">
                            No hay funcionarios habilitados en este contexto
                          </option>
                        ) : (
                          funcionarios.map((f) => (
                            <option
                              key={f.id_funcionario}
                              value={f.id_funcionario}
                            >
                              {f.nombre_usuario} ({f.unidad}) · Carga activa:{" "}
                              {f.asignaciones_activas}
                            </option>
                          ))
                        )}
                      </select>
                    )}
                  </label>

                  <label className="atencion-modal__field">
                    <span>Motivo de asignación / reasignación (opcional)</span>
                    <textarea
                      rows={3}
                      maxLength={500}
                      value={textoAccion}
                      onChange={(e) => setTextoAccion(e.target.value)}
                      placeholder="Ej. Distribución por carga operativa o especialidad..."
                      disabled={enviandoAccion}
                    />
                  </label>
                </>
              ) : accionActiva.tipo === "control" ? (
                <>
                  <label className="atencion-modal__field">
                    <span>Tipo de hallazgo *</span>
                    <select
                      value={tipoHallazgo}
                      onChange={(e) => setTipoHallazgo(e.target.value)}
                      disabled={enviandoAccion}
                      required
                    >
                      {TIPOS_HALLAZGO.map((item) => (
                        <option key={item.value} value={item.value}>
                          {item.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="atencion-modal__field">
                    <span>Estado inicial del control *</span>
                    <select
                      value={estadoControl}
                      onChange={(e) => setEstadoControl(e.target.value)}
                      disabled={enviandoAccion}
                      required
                    >
                      <option value="ABIERTO">ABIERTO</option>
                      <option value="EN_SEGUIMIENTO">EN_SEGUIMIENTO</option>
                    </select>
                  </label>

                  <label className="atencion-modal__field">
                    <span>{configModal.etiqueta}</span>
                    <textarea
                      rows={4}
                      maxLength={1000}
                      value={textoAccion}
                      onChange={(e) => setTextoAccion(e.target.value)}
                      placeholder={configModal.placeholder}
                      disabled={enviandoAccion}
                      required
                    />
                  </label>
                </>
              ) : (
                <label className="atencion-modal__field">
                  <span>{configModal.etiqueta}</span>
                  <textarea
                    rows={4}
                    maxLength={1000}
                    value={textoAccion}
                    onChange={(e) => setTextoAccion(e.target.value)}
                    placeholder={configModal.placeholder}
                    disabled={enviandoAccion}
                    required={accionActiva.tipo !== "aprobar"}
                  />
                </label>
              )}

              {errorAccion && (
                <p className="atencion-modal__error" role="alert">
                  {errorAccion}
                </p>
              )}

              <div className="atencion-modal__footer">
                <button
                  type="button"
                  className="atencion-button atencion-button--light"
                  onClick={cerrarModal}
                  disabled={enviandoAccion}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className={`atencion-button ${
                    accionActiva.tipo === "rechazar"
                      ? "atencion-button--danger"
                      : "atencion-button--primary"
                  }`}
                  disabled={
                    enviandoAccion ||
                    (accionActiva.tipo === "asignar" && cargandoFuncionarios)
                  }
                >
                  {enviandoAccion ? "Procesando..." : configModal.boton}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default function AtencionPage(props) {
  return (
    <ErrorBoundaryAtencion>
      <AtencionContenido {...props} />
    </ErrorBoundaryAtencion>
  );
}