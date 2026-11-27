const OPCIONES_ESTADO = [
  ["", "Todos los estados"],
  ["REGISTRADA", "Registrada"],
  ["EN_REVISION", "En revisión"],
  ["OBSERVADA", "Observada"],
  ["EN_CORRECCION", "En corrección"],
  ["APROBADA", "Aprobada"],
  ["PENDIENTE_PAGO", "Pendiente de pago"],
  ["EN_EMISION", "En emisión"],
  ["RECHAZADA", "Rechazada"],
  ["FINALIZADA", "Finalizada"],
  ["CANCELADA", "Cancelada"],
];

export default function FiltrosSolicitudes({ filtros, onChange, onBuscar, onLimpiar }) {
  function actualizar(campo, valor) {
    onChange((actuales) => ({ ...actuales, [campo]: valor }));
  }

  function enviar(event) {
    event.preventDefault();
    onBuscar();
  }

  return (
    <form className="atencion-filters" onSubmit={enviar}>
      <label className="atencion-field">
        <span>Estado de la solicitud</span>
        <select
          value={filtros.estado}
          onChange={(event) => actualizar("estado", event.target.value)}
        >
          {OPCIONES_ESTADO.map(([valor, etiqueta]) => (
            <option value={valor} key={valor}>{etiqueta}</option>
          ))}
        </select>
      </label>

      <label className="atencion-check">
        <input
          type="checkbox"
          checked={filtros.vencidas}
          onChange={(event) => actualizar("vencidas", event.target.checked)}
        />
        <span>Mostrar solamente vencidas</span>
      </label>

      <div className="atencion-filters__actions">
        <button className="atencion-button atencion-button--primary" type="submit">
          Aplicar filtros
        </button>
        <button className="atencion-button atencion-button--light" type="button" onClick={onLimpiar}>
          Limpiar
        </button>
      </div>
    </form>
  );
}
