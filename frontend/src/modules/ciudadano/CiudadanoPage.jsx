import { useEffect, useState } from "react";
import {
  listarOrdenesCobro,
  listarSolicitudes,
  registrarIntentoPago,
} from "../atencion/services/atencion.service";
import "../atencion/AtencionPage.css";

export default function CiudadanoPage({ usuario }) {
  const [solicitudes, setSolicitudes] = useState([]);
  const [ordenes, setOrdenes] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [recarga, setRecarga] = useState(0);

  const [medioPorOrden, setMedioPorOrden] = useState({});
  const [referenciaPorOrden, setReferenciaPorOrden] = useState({});
  const [pagandoOrdenId, setPagandoOrdenId] = useState(null);

  const [mensajeExito, setMensajeExito] = useState("");
  const [mensajeError, setMensajeError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    setCargando(true);
    setMensajeError("");

    Promise.all([
      listarSolicitudes({ limite: 50, desplazamiento: 0, signal: controller.signal }).catch(
        () => ({ items: [] })
      ),
      listarOrdenesCobro({}, controller.signal).catch(() => []),
    ])
      .then(([resSol, resOrd]) => {
        if (controller.signal.aborted) return;
        const listaSol = Array.isArray(resSol?.items)
          ? resSol.items
          : Array.isArray(resSol)
            ? resSol
            : [];
        const listaOrd = Array.isArray(resOrd) ? resOrd : [];
        setSolicitudes(listaSol);
        setOrdenes(listaOrd);
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setCargando(false);
        }
      });

    return () => controller.abort();
  }, [recarga]);

  async function handlePagarOrden(orden) {
    setMensajeExito("");
    setMensajeError("");
    setPagandoOrdenId(orden.id_orden);

    const medioPago = medioPorOrden[orden.id_orden] || "QR";
    const referenciaExterna = (referenciaPorOrden[orden.id_orden] || "").trim();

    try {
      const pago = await registrarIntentoPago(orden.id_orden, {
        medio_pago: medioPago,
        referencia_externa: referenciaExterna,
        importe_intentado: Number(orden.importe),
        aprobar: true,
      });

      setReferenciaPorOrden((prev) => ({ ...prev, [orden.id_orden]: "" }));
      setMensajeExito(
        `Pago realizado con éxito vía ${medioPago} (Ref: ${pago.referencia_externa}). Tu solicitud pasó a EN_EMISION.`
      );
      setRecarga((prev) => prev + 1);
    } catch (err) {
      setMensajeError(
        err?.response?.data?.message ||
          err?.message ||
          "No se pudo procesar el pago de la orden."
      );
    } finally {
      setPagandoOrdenId(null);
    }
  }

  return (
    <div className="atencion-module">
      <header className="atencion-header">
        <div>
          <span className="atencion-eyebrow">PORTAL DEL CIUDADANO</span>
          <h1>Mis solicitudes y órdenes de pago</h1>
          <p>
            Sesión activa: <strong>{usuario?.nombre || "Ciudadano"}</strong>.
            Revisa el avance de tus trámites y paga tus órdenes vigentes.
          </p>
        </div>

        <button
          type="button"
          className="atencion-button atencion-button--light"
          onClick={() => {
            setMensajeExito("");
            setMensajeError("");
            setRecarga((prev) => prev + 1);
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

      {mensajeError && (
        <div
          className="atencion-state atencion-state--error"
          role="alert"
          style={{ marginBottom: "16px" }}
        >
          <strong>No se pudo completar el pago</strong>
          <p>{mensajeError}</p>
        </div>
      )}

      <section className="atencion-cobros" aria-label="Mis órdenes de cobro">
        <div className="atencion-cobros__header">
          <div>
            <h3>Órdenes de cobro</h3>
            <span>
              Selecciona QR o pago digital para cancelar tus órdenes en estado
              VIGENTE
            </span>
          </div>
        </div>

        {cargando ? (
          <p className="atencion-cobros__empty">
            Consultando órdenes de cobro...
          </p>
        ) : ordenes.length === 0 ? (
          <p className="atencion-cobros__empty">
            No tienes órdenes de cobro emitidas por el momento.
          </p>
        ) : (
          <div className="atencion-auditoria__table-wrap">
            <table className="atencion-auditoria__table">
              <thead>
                <tr>
                  <th>Nro. Orden</th>
                  <th>Solicitud / Trámite</th>
                  <th>Importe</th>
                  <th>Estado</th>
                  <th>Medio de pago</th>
                  <th>Acción</th>
                </tr>
              </thead>
              <tbody>
                {ordenes.map((orden) => {
                  const medioActual = medioPorOrden[orden.id_orden] || "QR";
                  const intentos = Array.isArray(orden.intentos_pago)
                    ? orden.intentos_pago
                    : [];
                  const pagandoEsta = pagandoOrdenId === orden.id_orden;

                  return (
                    <tr key={orden.id_orden}>
                      <td>
                        <strong>{orden.numero_orden}</strong>
                        <div className="atencion-cobros__sub">
                          Intentos registrados: {intentos.length}
                        </div>
                      </td>
                      <td>
                        {orden.codigo_solicitud}
                        <div className="atencion-cobros__sub">
                          {orden.nombre_tramite || orden.estado_solicitud}
                        </div>
                      </td>
                      <td>
                        <strong>Bs. {Number(orden.importe).toFixed(2)}</strong>
                      </td>
                      <td>
                        <span className="atencion-auditoria__badge">
                          {orden.estado}
                        </span>
                      </td>
                      <td>
                        {orden.estado === "VIGENTE" ? (
                          <div className="atencion-cobros__controls">
                            <select
                              value={medioActual}
                              onChange={(e) =>
                                setMedioPorOrden((prev) => ({
                                  ...prev,
                                  [orden.id_orden]: e.target.value,
                                }))
                              }
                              disabled={pagandoEsta}
                            >
                              <option value="QR">Pago QR</option>
                              <option value="DIGITAL">Transferencia / Digital</option>
                            </select>

                            <input
                              type="text"
                              placeholder={
                                medioActual === "QR"
                                  ? "Comprobante QR (opcional)"
                                  : "Nro. de operación (opcional)"
                              }
                              value={referenciaPorOrden[orden.id_orden] || ""}
                              onChange={(e) =>
                                setReferenciaPorOrden((prev) => ({
                                  ...prev,
                                  [orden.id_orden]: e.target.value,
                                }))
                              }
                              disabled={pagandoEsta}
                            />
                          </div>
                        ) : (
                          <span className="atencion-cobros__sub">
                            {intentos[0]?.referencia_externa
                              ? `Ref: ${intentos[0].referencia_externa}`
                              : "—"}
                          </span>
                        )}
                      </td>
                      <td>
                        {orden.estado === "PAGADA" ? (
                          <span className="atencion-cobros__pagada">
                            Pagada
                          </span>
                        ) : orden.estado === "VIGENTE" ? (
                          <button
                            type="button"
                            className="atencion-cobros__btn atencion-cobros__btn--aprobar"
                            onClick={() => handlePagarOrden(orden)}
                            disabled={pagandoEsta}
                          >
                            {pagandoEsta
                              ? "Procesando..."
                              : `Pagar Bs. ${Number(orden.importe).toFixed(2)}`}
                          </button>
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

      <section
        className="atencion-auditoria"
        aria-label="Mis solicitudes registradas"
      >
        <div className="atencion-auditoria__header">
          <h3>Mis solicitudes</h3>
          <span>{solicitudes.length} solicitud(es) encontrada(s)</span>
        </div>

        {cargando ? (
          <p className="atencion-cobros__empty">Cargando solicitudes...</p>
        ) : solicitudes.length === 0 ? (
          <p className="atencion-cobros__empty">
            No se encontraron solicitudes asociadas.
          </p>
        ) : (
          <div className="atencion-auditoria__table-wrap">
            <table className="atencion-auditoria__table">
              <thead>
                <tr>
                  <th>Código</th>
                  <th>Trámite</th>
                  <th>Estado actual</th>
                  <th>Fecha límite</th>
                </tr>
              </thead>
              <tbody>
                {solicitudes.map((sol) => (
                  <tr key={sol.id_solicitud}>
                    <td>
                      <strong>{sol.codigo_solicitud}</strong>
                    </td>
                    <td>{sol.nombre_tramite || "Trámite ciudadano"}</td>
                    <td>
                      <span className="atencion-auditoria__badge">
                        {sol.estado_actual}
                      </span>
                    </td>
                    <td>
                      {sol.fecha_limite
                        ? new Date(sol.fecha_limite).toLocaleDateString("es-BO")
                        : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}