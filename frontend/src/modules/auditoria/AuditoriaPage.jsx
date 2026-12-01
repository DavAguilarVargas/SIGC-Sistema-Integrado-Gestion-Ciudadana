import { useEffect, useState } from "react";
import { listarAuditoria } from "../atencion/services/atencion.service";
import "../atencion/AtencionPage.css";

const LIMITE_PAGINA = 25;

const FILTROS_INICIALES = {
  operacion: "",
  entidad_afectada: "",
  usuario: "",
  fecha_desde: "",
  fecha_hasta: "",
};

function formatearDetalle(detalleTexto) {
  if (!detalleTexto) return "—";
  try {
    const obj =
      typeof detalleTexto === "string"
        ? JSON.parse(detalleTexto)
        : detalleTexto;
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

export default function AuditoriaPage() {
  const [filtros, setFiltros] = useState(FILTROS_INICIALES);
  const [filtrosAplicados, setFiltrosAplicados] = useState(FILTROS_INICIALES);
  const [pagina, setPagina] = useState(1);
  const [recarga, setRecarga] = useState(0);

  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    setCargando(true);
    setError("");

    const params = {
      limite: LIMITE_PAGINA,
      desplazamiento: (pagina - 1) * LIMITE_PAGINA,
    };
    if (filtrosAplicados.operacion) params.operacion = filtrosAplicados.operacion;
    if (filtrosAplicados.entidad_afectada) {
      params.entidad_afectada = filtrosAplicados.entidad_afectada;
    }
    if (filtrosAplicados.usuario) params.usuario = filtrosAplicados.usuario;
    if (filtrosAplicados.fecha_desde) {
      params.fecha_desde = filtrosAplicados.fecha_desde;
    }
    if (filtrosAplicados.fecha_hasta) {
      params.fecha_hasta = filtrosAplicados.fecha_hasta;
    }

    listarAuditoria(params, controller.signal)
      .then((data) => {
        setItems(Array.isArray(data?.items) ? data.items : []);
        setTotal(Number(data?.paginacion?.total ?? 0));
      })
      .catch((err) => {
        if (err?.name === "CanceledError" || err?.code === "ERR_CANCELED") {
          return;
        }
        setError(
          err?.response?.data?.message ||
            err?.message ||
            "No fue posible consultar los registros de auditoría."
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setCargando(false);
        }
      });

    return () => controller.abort();
  }, [filtrosAplicados, pagina, recarga]);

  function handleBuscar(e) {
    e.preventDefault();
    setPagina(1);
    setFiltrosAplicados({ ...filtros });
  }

  function handleLimpiar() {
    setFiltros(FILTROS_INICIALES);
    setPagina(1);
    setFiltrosAplicados(FILTROS_INICIALES);
  }

  const totalPaginas = Math.max(1, Math.ceil(total / LIMITE_PAGINA));

  return (
    <div className="atencion-module">
      <header className="atencion-header">
        <div>
          <span className="atencion-eyebrow">CONTROL Y TRAZABILIDAD (RN-15)</span>
          <h1>Bitácora global de auditoría</h1>
          <p>
            Registro cronológico e inmutable de operaciones críticas ejecutadas
            en la plataforma SIGC.
          </p>
        </div>

        <button
          type="button"
          className="atencion-button atencion-button--light"
          onClick={() => setRecarga((prev) => prev + 1)}
        >
          ↻ Actualizar
        </button>
      </header>

      <section className="atencion-list-panel">
        <form
          onSubmit={handleBuscar}
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))",
            gap: "12px",
            marginBottom: "16px",
          }}
        >
          <input
            type="text"
            placeholder="Operación (ej. APROBAR, PAGO)"
            value={filtros.operacion}
            onChange={(e) =>
              setFiltros((prev) => ({ ...prev, operacion: e.target.value }))
            }
          />
          <select
            value={filtros.entidad_afectada}
            onChange={(e) =>
              setFiltros((prev) => ({
                ...prev,
                entidad_afectada: e.target.value,
              }))
            }
          >
            <option value="">Todas las entidades</option>
            <option value="solicitud">solicitud</option>
            <option value="asignacion_solicitud">asignacion_solicitud</option>
            <option value="orden_cobro">orden_cobro</option>
            <option value="pago">pago</option>
            <option value="control_tramite">control_tramite</option>
            <option value="usuario">usuario</option>
          </select>
          <input
            type="text"
            placeholder="Usuario o ID"
            value={filtros.usuario}
            onChange={(e) =>
              setFiltros((prev) => ({ ...prev, usuario: e.target.value }))
            }
          />
          <input
            type="date"
            aria-label="Fecha desde"
            value={filtros.fecha_desde}
            onChange={(e) =>
              setFiltros((prev) => ({ ...prev, fecha_desde: e.target.value }))
            }
          />
          <input
            type="date"
            aria-label="Fecha hasta"
            value={filtros.fecha_hasta}
            onChange={(e) =>
              setFiltros((prev) => ({ ...prev, fecha_hasta: e.target.value }))
            }
          />
          <div style={{ display: "flex", gap: "8px" }}>
            <button
              type="submit"
              className="atencion-button atencion-button--primary"
            >
              Filtrar
            </button>
            <button
              type="button"
              className="atencion-button atencion-button--light"
              onClick={handleLimpiar}
            >
              Limpiar
            </button>
          </div>
        </form>

        <div className="atencion-list-panel__heading">
          <div>
            <h2>Eventos registrados</h2>
            <p>
              {total} {total === 1 ? "registro encontrado" : "registros encontrados"}
            </p>
          </div>
          <span className="atencion-list-panel__count">
            Solo lectura · Integridad garantizada
          </span>
        </div>

        {cargando ? (
          <div className="atencion-state" role="status">
            <span className="atencion-spinner" />
            <strong>Consultando bitácora de auditoría</strong>
          </div>
        ) : error ? (
          <div className="atencion-state atencion-state--error" role="alert">
            <strong>No fue posible cargar la auditoría</strong>
            <p>{error}</p>
          </div>
        ) : items.length === 0 ? (
          <div className="atencion-empty">
            <strong>Sin eventos para los filtros seleccionados</strong>
          </div>
        ) : (
          <div className="atencion-auditoria__table-wrap">
            <table className="atencion-auditoria__table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Fecha y hora</th>
                  <th>Usuario</th>
                  <th>Operación</th>
                  <th>Entidad</th>
                  <th>Detalle técnico</th>
                </tr>
              </thead>
              <tbody>
                {items.map((reg) => (
                  <tr key={reg.id_auditoria}>
                    <td>#{reg.id_auditoria}</td>
                    <td>
                      {reg.fecha_hora
                        ? new Date(reg.fecha_hora).toLocaleString("es-BO")
                        : "—"}
                    </td>
                    <td>
                      <strong>
                        {reg.nombre_usuario || `Usuario #${reg.id_usuario}`}
                      </strong>
                      {reg.correo && (
                        <div className="atencion-cobros__sub">{reg.correo}</div>
                      )}
                    </td>
                    <td>
                      <span className="atencion-auditoria__badge">
                        {reg.operacion}
                      </span>
                    </td>
                    <td>
                      {reg.entidad_afectada} #{reg.id_elemento_afectado}
                    </td>
                    <td className="atencion-auditoria__detalle">
                      {formatearDetalle(reg.detalle)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="atencion-pagination">
          <span>
            Página {pagina} de {totalPaginas}
          </span>
          <div>
            <button
              type="button"
              className="atencion-button atencion-button--light"
              onClick={() => setPagina((p) => Math.max(1, p - 1))}
              disabled={pagina <= 1}
            >
              Anterior
            </button>
            <button
              type="button"
              className="atencion-button atencion-button--light"
              onClick={() => setPagina((p) => Math.min(totalPaginas, p + 1))}
              disabled={pagina >= totalPaginas || total === 0}
            >
              Siguiente
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}