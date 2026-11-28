const ESTADOS = {
  REGISTRADA: { etiqueta: "Registrada", clase: "registrada" },
  EN_REVISION: { etiqueta: "En revisión", clase: "revision" },
  OBSERVADA: { etiqueta: "Observada", clase: "observada" },
  EN_CORRECCION: { etiqueta: "En corrección", clase: "correccion" },
  APROBADA: { etiqueta: "Aprobada", clase: "aprobada" },
  PENDIENTE_PAGO: { etiqueta: "Pendiente de pago", clase: "pago" },
  EN_EMISION: { etiqueta: "En emisión", clase: "emision" },
  RECHAZADA: { etiqueta: "Rechazada", clase: "rechazada" },
  FINALIZADA: { etiqueta: "Finalizada", clase: "finalizada" },
  CANCELADA: { etiqueta: "Cancelada", clase: "cancelada" },
};

export default function EstadoSolicitud({ estado }) {
  const config = ESTADOS[estado] || {
    etiqueta: estado || "Sin estado",
    clase: "desconocido",
  };

  return (
    <span className={`atencion-status atencion-status--${config.clase}`}>
      <span className="atencion-status__dot" />
      {config.etiqueta}
    </span>
  );
}
