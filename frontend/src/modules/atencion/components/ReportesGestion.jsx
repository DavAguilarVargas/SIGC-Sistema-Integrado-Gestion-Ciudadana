import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";

function escaparCsv(valor) {
  const texto = String(valor ?? "");
  if (texto.includes(",") || texto.includes('"') || texto.includes("\n")) {
    return `"${texto.replaceAll('"', '""')}"`;
  }
  return texto;
}

export default function ReportesGestion({
  reporte,
  cargando,
  estadoFiltro,
  onChangeEstadoFiltro,
  onActualizar,
}) {
  if (!reporte && !cargando) {
    return null;
  }

  const tiempos = reporte?.tiempos_y_plazos || {};
  const porEstado = Array.isArray(reporte?.por_estado) ? reporte.por_estado : [];
  const cargaFuncionarios = Array.isArray(reporte?.carga_funcionarios)
    ? reporte.carga_funcionarios
    : [];
  const porTramite = Array.isArray(reporte?.por_tramite)
    ? reporte.por_tramite
    : [];

  function exportarCsv() {
    if (!reporte) return;
    const filas = [
      ["Sección", "Indicador / Elemento", "Valor"],
      ["Resumen", "Alcance", reporte.alcance || "Institucion"],
      ["Resumen", "Filtro estado", reporte.filtro_estado || "TODOS"],
      [
        "Tiempos y plazos",
        "Horas promedio asignación",
        tiempos.horas_promedio_asignacion ?? "N/D",
      ],
      [
        "Tiempos y plazos",
        "Horas promedio atención",
        tiempos.horas_promedio_atencion ?? "N/D",
      ],
      [
        "Tiempos y plazos",
        "Cumplimiento de plazos (%)",
        `${tiempos.cumplimiento_plazos_pct ?? 100}%`,
      ],
      ...porEstado.map((item) => ["Por estado", item.estado, item.total]),
      ...cargaFuncionarios.map((f) => [
        "Carga funcionario",
        `${f.nombre_usuario} (${f.unidad})`,
        f.asignaciones_activas,
      ]),
      ...porTramite.map((t) => [
        "Por trámite",
        t.tramite,
        `Total: ${t.total} | Finalizadas: ${t.finalizadas} | Observadas: ${t.observadas} | Vencidas: ${t.vencidas}`,
      ]),
    ];

    const csvContenido = filas
      .map((fila) => fila.map(escaparCsv).join(","))
      .join("\n");
    const blob = new Blob(["\uFEFF" + csvContenido], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const enlace = document.createElement("a");
    enlace.href = url;
    enlace.download = `reporte-gestion-sigc-${new Date()
      .toISOString()
      .slice(0, 10)}.csv`;
    enlace.click();
    URL.revokeObjectURL(url);
  }

  function exportarPdf() {
    if (!reporte) return;

    const doc = new jsPDF();
    const fechaTexto = reporte.generado_en
      ? new Date(reporte.generado_en).toLocaleString("es-BO")
      : new Date().toLocaleString("es-BO");

    doc.setFontSize(15);
    doc.text("Reporte de Gestión Institucional (SIGC - CU-14)", 14, 18);

    doc.setFontSize(10);
    doc.setTextColor(90);
    doc.text(
      `Alcance: ${reporte.alcance} | Filtro estado: ${reporte.filtro_estado} | Generado: ${fechaTexto}`,
      14,
      25
    );
    doc.text(
      `Tiempo prom. asignación: ${
        tiempos.horas_promedio_asignacion != null
          ? `${tiempos.horas_promedio_asignacion} h`
          : "Sin datos"
      } | Tiempo prom. atención: ${
        tiempos.horas_promedio_atencion != null
          ? `${tiempos.horas_promedio_atencion} h`
          : "Sin datos"
      } | Cumplimiento plazos: ${tiempos.cumplimiento_plazos_pct ?? 100}%`,
      14,
      31
    );

    doc.setTextColor(30);
    doc.setFontSize(12);
    doc.text("Solicitudes por estado", 14, 41);

    autoTable(doc, {
      startY: 44,
      head: [["Estado", "Cantidad"]],
      body: porEstado.length
        ? porEstado.map((e) => [e.estado, String(e.total)])
        : [["Sin registros", "0"]],
    });

    const yFuncionarios = (doc.lastAutoTable?.finalY || 55) + 10;
    doc.text("Carga activa por funcionario", 14, yFuncionarios);

    autoTable(doc, {
      startY: yFuncionarios + 3,
      head: [["Funcionario", "Unidad", "Asignaciones activas"]],
      body: cargaFuncionarios.length
        ? cargaFuncionarios.map((f) => [
            f.nombre_usuario,
            f.unidad,
            String(f.asignaciones_activas),
          ])
        : [["Sin funcionarios", "—", "0"]],
    });

    const yTramites = (doc.lastAutoTable?.finalY || 80) + 10;
    doc.text("Resumen por trámite", 14, yTramites);

    autoTable(doc, {
      startY: yTramites + 3,
      head: [["Trámite", "Total", "Finalizadas", "Observadas", "Vencidas"]],
      body: porTramite.length
        ? porTramite.map((t) => [
            t.tramite,
            String(t.total),
            String(t.finalizadas),
            String(t.observadas),
            String(t.vencidas),
          ])
        : [["Sin trámites", "0", "0", "0", "0"]],
    });

    doc.save(
      `reporte-gestion-sigc-${new Date().toISOString().slice(0, 10)}.pdf`
    );
  }

  return (
    <section
      className="atencion-cobros"
      aria-label="Reportes de gestión institucional"
    >
      <div className="atencion-cobros__header">
        <div>
          <h3>Reportes de gestión (CU-14)</h3>
          <span>
            Estados, tiempos promedio, cumplimiento de plazos, carga laboral y
            trámites
          </span>
        </div>

        <div className="atencion-cobros__form">
          <select
            value={estadoFiltro}
            onChange={(e) => onChangeEstadoFiltro(e.target.value)}
            aria-label="Filtrar reporte por estado"
          >
            <option value="">Todos los estados</option>
            <option value="REGISTRADA">REGISTRADA</option>
            <option value="EN_REVISION">EN_REVISION</option>
            <option value="OBSERVADA">OBSERVADA</option>
            <option value="EN_CORRECCION">EN_CORRECCION</option>
            <option value="APROBADA">APROBADA</option>
            <option value="PENDIENTE_PAGO">PENDIENTE_PAGO</option>
            <option value="EN_EMISION">EN_EMISION</option>
            <option value="RECHAZADA">RECHAZADA</option>
            <option value="FINALIZADA">FINALIZADA</option>
            <option value="CANCELADA">CANCELADA</option>
          </select>

          <button
            type="button"
            className="atencion-button atencion-button--light"
            onClick={onActualizar}
            disabled={cargando}
          >
            Generar reporte
          </button>

          <button
            type="button"
            className="atencion-button atencion-button--light"
            onClick={exportarCsv}
            disabled={cargando || !reporte}
          >
            Exportar CSV
          </button>

          <button
            type="button"
            className="atencion-button atencion-button--primary"
            onClick={exportarPdf}
            disabled={cargando || !reporte}
          >
            Exportar PDF
          </button>
        </div>
      </div>

      {cargando ? (
        <p className="atencion-cobros__empty">Generando reporte de gestión...</p>
      ) : (
        <>
          <div className="atencion-kpis__grid" style={{ marginBottom: 14 }}>
            <article className="atencion-kpi-card">
              <span>Tiempo prom. asignación</span>
              <strong>
                {tiempos.horas_promedio_asignacion != null
                  ? `${tiempos.horas_promedio_asignacion} h`
                  : "—"}
              </strong>
            </article>
            <article className="atencion-kpi-card">
              <span>Tiempo prom. atención</span>
              <strong>
                {tiempos.horas_promedio_atencion != null
                  ? `${tiempos.horas_promedio_atencion} h`
                  : "—"}
              </strong>
            </article>
            <article className="atencion-kpi-card">
              <span>Cumplimiento plazos</span>
              <strong>{tiempos.cumplimiento_plazos_pct ?? 100}%</strong>
            </article>
          </div>

          <div className="atencion-auditoria__table-wrap">
            <table className="atencion-auditoria__table">
              <thead>
                <tr>
                  <th>Trámite</th>
                  <th>Total</th>
                  <th>Finalizadas</th>
                  <th>Observadas</th>
                  <th>Vencidas</th>
                </tr>
              </thead>
              <tbody>
                {porTramite.length === 0 ? (
                  <tr>
                    <td colSpan={5}>
                      No hay solicitudes para los filtros seleccionados.
                    </td>
                  </tr>
                ) : (
                  porTramite.map((fila) => (
                    <tr key={fila.id_tramite}>
                      <td>{fila.tramite}</td>
                      <td>
                        <strong>{fila.total}</strong>
                      </td>
                      <td>{fila.finalizadas}</td>
                      <td>{fila.observadas}</td>
                      <td>{fila.vencidas}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}