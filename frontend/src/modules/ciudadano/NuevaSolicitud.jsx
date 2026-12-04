import { useEffect, useMemo, useState } from "react";
import {crearSolicitud, subirDocumentoSolicitud,} from "./ciudadano.api";
import "../../App.css";

const EXTENSIONES_PERMITIDAS = [".pdf", ".jpg", ".jpeg", ".png"];
const TIPOS_MIME_PERMITIDOS = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
]);
const TAMANO_MAX_BYTES = 5 * 1024 * 1024; // 5 MB

function formatearTamano(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 KB";
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatearCosto(tramite) {
  if (!tramite?.requiere_pago) {
    return "No requiere pago";
  }
  const costo = Number(tramite.costo);
  if (!Number.isFinite(costo)) {
    return "Costo por confirmar";
  }
  return new Intl.NumberFormat("es-BO", {
    style: "currency",
    currency: "BOB",
    minimumFractionDigits: 2,
  }).format(costo);
}

function calcularFechaLimiteEstimada(plazoDias) {
  const dias = Number(plazoDias);
  if (!Number.isInteger(dias) || dias <= 0) return null;
  const fecha = new Date();
  fecha.setDate(fecha.getDate() + dias);
  return fecha.toLocaleDateString("es-BO", {
    year: "numeric",
    month: "short",
    day: "2-digit",
  });
}

function validarArchivo(archivo) {
  if (!archivo) return null;

  const nombreMinuscula = archivo.name.toLowerCase();
  const extensionValida = EXTENSIONES_PERMITIDAS.some((ext) =>
    nombreMinuscula.endsWith(ext)
  );
  const mimeValido =
    !archivo.type || TIPOS_MIME_PERMITIDOS.has(archivo.type.toLowerCase());

  if (!extensionValida || !mimeValido) {
    return "Formato no permitido. Usa PDF, JPG o PNG.";
  }

  if (archivo.size > TAMANO_MAX_BYTES) {
    return `El archivo supera el límite de ${formatearTamano(TAMANO_MAX_BYTES)}.`;
  }

  return null;
}

function NuevaSolicitud({ tramite, usuario, onBack, onCreated }) {
  const ciudadanoInicial = usuario?.ciudadano || usuario || {};

  const [nombres, setNombres] = useState(ciudadanoInicial.nombres || "");
  const [apellidos, setApellidos] = useState(ciudadanoInicial.apellidos || "");
  const [numeroDocumento, setNumeroDocumento] = useState(
    ciudadanoInicial.numero_documento || ""
  );
  const [correo, setCorreo] = useState(ciudadanoInicial.correo || "");
  const [observacionCiudadano, setObservacionCiudadano] = useState("");

  // Mapa { [id_requisito]: File }
  const [archivosPorRequisito, setArchivosPorRequisito] = useState({});
  // Documento complementario opcional (id_requisito = null)
  const [archivoComplementario, setArchivoComplementario] = useState(null);

  const [confirmacionEnvio, setConfirmacionEnvio] = useState(false);
  const [erroresCampo, setErroresCampo] = useState({});
  const [erroresArchivo, setErroresArchivo] = useState({});
  const [errorGeneral, setErrorGeneral] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [solicitudCreada, setSolicitudCreada] = useState(null);

  useEffect(() => {
    const datos = usuario?.ciudadano || usuario;
    if (!datos) return;
    if (datos.nombres) setNombres((prev) => prev || datos.nombres);
    if (datos.apellidos) setApellidos((prev) => prev || datos.apellidos);
    if (datos.numero_documento) {
      setNumeroDocumento((prev) => prev || datos.numero_documento);
    }
    if (datos.correo) setCorreo((prev) => prev || datos.correo);
  }, [usuario]);

  const requisitos = useMemo(
    () => (Array.isArray(tramite?.requisitos) ? tramite.requisitos : []),
    [tramite]
  );

  const fechaLimiteEstimada = useMemo(
    () => calcularFechaLimiteEstimada(tramite?.plazo_dias),
    [tramite?.plazo_dias]
  );

  if (!tramite) {
    return (
      <div className="app-shell">
        <main className="catalog-section">
          <div className="container">
            <div className="empty-state">
              <span className="empty-state__eyebrow">SIN TRÁMITE SELECCIONADO</span>
              <h3>Selecciona un trámite para iniciar tu solicitud</h3>
              <p>
                Vuelve al catálogo de trámites y elige el servicio que deseas
                gestionar.
              </p>
              <button
                type="button"
                className="secondary-button"
                onClick={onBack}
              >
                Volver al catálogo
              </button>
            </div>
          </div>
        </main>
      </div>
    );
  }

  function manejarSeleccionArchivoRequisito(idRequisito, event) {
    const archivo = event.target.files?.[0] || null;
    event.target.value = "";

    if (!archivo) return;

    const errorValidacion = validarArchivo(archivo);
    if (errorValidacion) {
      setErroresArchivo((prev) => ({
        ...prev,
        [idRequisito]: errorValidacion,
      }));
      return;
    }

    setErroresArchivo((prev) => {
      const copia = { ...prev };
      delete copia[idRequisito];
      return copia;
    });

    setArchivosPorRequisito((prev) => ({
      ...prev,
      [idRequisito]: archivo,
    }));
  }

  function quitarArchivoRequisito(idRequisito) {
    setArchivosPorRequisito((prev) => {
      const copia = { ...prev };
      delete copia[idRequisito];
      return copia;
    });
  }

  function manejarArchivoComplementario(event) {
    const archivo = event.target.files?.[0] || null;
    event.target.value = "";

    if (!archivo) return;

    const errorValidacion = validarArchivo(archivo);
    if (errorValidacion) {
      setErroresArchivo((prev) => ({
        ...prev,
        complementario: errorValidacion,
      }));
      return;
    }

    setErroresArchivo((prev) => {
      const copia = { ...prev };
      delete copia.complementario;
      return copia;
    });

    setArchivoComplementario(archivo);
  }

  function validarFormulario() {
    const nuevosErroresCampo = {};
    const nuevosErroresArchivo = {};

    if (!nombres.trim()) {
      nuevosErroresCampo.nombres = "Ingresa tus nombres.";
    }
    if (!apellidos.trim()) {
      nuevosErroresCampo.apellidos = "Ingresa tus apellidos.";
    }
    if (!numeroDocumento.trim()) {
      nuevosErroresCampo.numeroDocumento = "Ingresa tu número de documento (CI).";
    }
    if (!correo.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo.trim())) {
      nuevosErroresCampo.correo = "Ingresa un correo electrónico válido.";
    }

    for (const req of requisitos) {
      if (req.obligatorio && !archivosPorRequisito[req.id_requisito]) {
        nuevosErroresArchivo[req.id_requisito] =
          "Este requisito es obligatorio: adjunta un archivo.";
      }
    }

    if (!confirmacionEnvio) {
      nuevosErroresCampo.confirmacion =
        "Debes confirmar que los datos y documentos son correctos antes de enviar.";
    }

    setErroresCampo(nuevosErroresCampo);
    setErroresArchivo((prev) => ({ ...prev, ...nuevosErroresArchivo }));

    return (
      Object.keys(nuevosErroresCampo).length === 0 &&
      Object.keys(nuevosErroresArchivo).length === 0
    );
  }

  async function manejarEnvio(event) {
    event.preventDefault();
    setErrorGeneral("");

    if (!validarFormulario()) {
      setErrorGeneral("Revisa los campos marcados antes de enviar la solicitud.");
      return;
    }

    setEnviando(true);

    try {
      const payloadSolicitud = {
        id_tramite: tramite.id_tramite,
        solicitante: {
          nombres: nombres.trim(),
          apellidos: apellidos.trim(),
          numero_documento: numeroDocumento.trim(),
          correo: correo.trim(),
        },
        observacion: observacionCiudadano.trim() || null,
      };

      const creada = await crearSolicitud(payloadSolicitud);
      const idSolicitud =
        creada?.id_solicitud ?? creada?.solicitud?.id_solicitud ?? creada?.id;

      const fallosDocumentos = [];

      if (idSolicitud) {
        const tareasDocumentos = [];

        for (const [idRequisitoStr, archivo] of Object.entries(
          archivosPorRequisito
        )) {
          const formData = new FormData();
          formData.append("archivo", archivo);
          formData.append("id_requisito", idRequisitoStr);
          tareasDocumentos.push(
            subirDocumentoSolicitud(idSolicitud, formData).catch((err) => {
              fallosDocumentos.push(
                err.response?.data?.message ||
                  `No se pudo subir "${archivo.name}".`
              );
            })
          );
        }

        if (archivoComplementario) {
          const formData = new FormData();
          formData.append("archivo", archivoComplementario);
          tareasDocumentos.push(
            subirDocumentoSolicitud(idSolicitud, formData).catch((err) => {
              fallosDocumentos.push(
                err.response?.data?.message ||
                  `No se pudo subir "${archivoComplementario.name}".`
              );
            })
          );
        }

        if (tareasDocumentos.length > 0) {
          await Promise.all(tareasDocumentos);
        }
      }

      if (fallosDocumentos.length > 0) {
        setErrorGeneral(
          `La solicitud se registró, pero hubo problemas con algunos documentos: ${fallosDocumentos.join(" ")}`
        );
      }

      setSolicitudCreada(creada);
      onCreated?.(creada);
    } catch (error) {
      setErrorGeneral(
        error.response?.data?.message ||
          error.message ||
          "No fue posible registrar la solicitud. Verifica tu sesión e inténtalo de nuevo."
      );
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="app-shell">
      <div className="top-strip">
        <div className="container top-strip__inner">
          <span>SERVICIOS PÚBLICOS · EXPERIENCIA CIUDADANA</span>
          <span className="top-strip__right">
            <span className="status-dot" />
            Nueva solicitud de trámite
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
            Volver al catálogo
          </button>
        </div>
      </header>

      <main className="catalog-section">
        <div className="container">
          <div className="section-heading">
            <div>
              <div className="eyebrow eyebrow--dark">
                <span className="eyebrow__line" />
                REGISTRO DE SOLICITUD
              </div>
              <h2>{tramite.nombre}</h2>
              <p>
                {tramite.institucion || "Institución pública"} · Completa tus
                datos y adjunta los documentos requeridos.
              </p>
            </div>
          </div>

          <div className="detail-facts" style={{ marginBottom: "24px", background: "var(--color-surface)" }}>
            <div className="detail-fact">
              <span>
                <small>Costo publicado</small>
                <strong>{formatearCosto(tramite)}</strong>
              </span>
            </div>
            <div className="detail-fact">
              <span>
                <small>Plazo estimado</small>
                <strong>
                  {tramite.plazo_dias
                    ? `${tramite.plazo_dias} días${
                        fechaLimiteEstimada ? ` (límite aprox. ${fechaLimiteEstimada})` : ""
                      }`
                    : "Plazo no publicado"}
                </strong>
              </span>
            </div>
          </div>

          {solicitudCreada && (
            <div
              className="tramite-card"
              style={{ marginBottom: "24px", minHeight: "auto" }}
              role="status"
            >
              <span className="tramite-card__category">SOLICITUD REGISTRADA</span>
              <h3>
                Código de seguimiento:{" "}
                {solicitudCreada.codigo_solicitud ||
                  solicitudCreada.solicitud?.codigo_solicitud ||
                  "Generado en servidor"}
              </h3>
              <p className="tramite-card__description" style={{ WebkitLineClamp: "unset" }}>
                Tu solicitud fue enviada. Conserva el código de seguimiento para
                consultar su estado y observaciones.
              </p>
              <div className="detail-panel__footer" style={{ paddingTop: "14px" }}>
                <button
                  type="button"
                  className="secondary-button"
                  onClick={onBack}
                >
                  Ir al catálogo
                </button>
              </div>
            </div>
          )}

          {errorGeneral && (
            <div className="inline-notice" role="alert" style={{ marginBottom: "20px" }}>
              <span>{errorGeneral}</span>
            </div>
          )}

          <form onSubmit={manejarEnvio} noValidate>
            <section
              className="tramite-card"
              style={{ minHeight: "auto", marginBottom: "20px" }}
            >
              <span className="tramite-card__category">1. DATOS DEL SOLICITANTE</span>
              <h3 style={{ marginBottom: "16px" }}>Información de contacto</h3>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
                  gap: "16px",
                }}
              >
                <label className="search-field">
                  <span className="field-label">Nombres *</span>
                  <span className="search-field__control">
                    <input
                      type="text"
                      value={nombres}
                      onChange={(e) => setNombres(e.target.value)}
                      placeholder="Ej. Andrea"
                    />
                  </span>
                  {erroresCampo.nombres && (
                    <small style={{ color: "var(--sigc-danger)" }}>
                      {erroresCampo.nombres}
                    </small>
                  )}
                </label>

                <label className="search-field">
                  <span className="field-label">Apellidos *</span>
                  <span className="search-field__control">
                    <input
                      type="text"
                      value={apellidos}
                      onChange={(e) => setApellidos(e.target.value)}
                      placeholder="Ej. Rojas"
                    />
                  </span>
                  {erroresCampo.apellidos && (
                    <small style={{ color: "var(--sigc-danger)" }}>
                      {erroresCampo.apellidos}
                    </small>
                  )}
                </label>

                <label className="search-field">
                  <span className="field-label">Documento de identidad (CI) *</span>
                  <span className="search-field__control">
                    <input
                      type="text"
                      value={numeroDocumento}
                      onChange={(e) => setNumeroDocumento(e.target.value)}
                      placeholder="Ej. 1234567 LP"
                    />
                  </span>
                  {erroresCampo.numeroDocumento && (
                    <small style={{ color: "var(--sigc-danger)" }}>
                      {erroresCampo.numeroDocumento}
                    </small>
                  )}
                </label>

                <label className="search-field">
                  <span className="field-label">Correo electrónico *</span>
                  <span className="search-field__control">
                    <input
                      type="email"
                      value={correo}
                      onChange={(e) => setCorreo(e.target.value)}
                      placeholder="correo@ejemplo.com"
                    />
                  </span>
                  {erroresCampo.correo && (
                    <small style={{ color: "var(--sigc-danger)" }}>
                      {erroresCampo.correo}
                    </small>
                  )}
                </label>
              </div>

              <label className="search-field" style={{ marginTop: "16px" }}>
                <span className="field-label">Detalle o referencia adicional (opcional)</span>
                <span className="search-field__control">
                  <input
                    type="text"
                    value={observacionCiudadano}
                    onChange={(e) => setObservacionCiudadano(e.target.value)}
                    placeholder="Datos complementarios del trámite si aplican"
                    maxLength={500}
                  />
                </span>
              </label>
            </section>

            <section
              className="tramite-card"
              style={{ minHeight: "auto", marginBottom: "20px" }}
            >
              <span className="tramite-card__category">2. CARGA DE DOCUMENTOS</span>
              <h3 style={{ marginBottom: "6px" }}>Requisitos del trámite</h3>
              <p className="detail-muted" style={{ marginBottom: "18px" }}>
                Formatos permitidos: PDF, JPG o PNG. Tamaño máximo por archivo:{" "}
                {formatearTamano(TAMANO_MAX_BYTES)}.
              </p>

              {requisitos.length === 0 ? (
                <p className="detail-muted">
                  Este trámite no tiene requisitos documentales listados.
                </p>
              ) : (
                <ul className="requirement-list">
                  {requisitos.map((req) => {
                    const archivoActual = archivosPorRequisito[req.id_requisito];
                    const errorReq = erroresArchivo[req.id_requisito];

                    return (
                      <li
                        key={req.id_requisito}
                        style={{
                          padding: "14px",
                          border: "1px solid var(--sigc-border)",
                          borderRadius: "8px",
                          background: "var(--color-canvas)",
                        }}
                      >
                        <span style={{ flex: 1 }}>
                          <strong>{req.nombre}</strong>{" "}
                          <small>
                            {req.obligatorio ? "· Obligatorio" : "· Opcional"}
                          </small>
                          {req.descripcion && <p>{req.descripcion}</p>}
                          {req.observaciones && <p>{req.observaciones}</p>}

                          <div
                            style={{
                              marginTop: "10px",
                              display: "flex",
                              flexWrap: "wrap",
                              alignItems: "center",
                              gap: "10px",
                            }}
                          >
                            <input
                              type="file"
                              accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                              onChange={(e) =>
                                manejarSeleccionArchivoRequisito(
                                  req.id_requisito,
                                  e
                                )
                              }
                            />

                            {archivoActual && (
                              <>
                                <small style={{ color: "var(--sigc-green-dark)" }}>
                                  {archivoActual.name} (
                                  {formatearTamano(archivoActual.size)})
                                </small>
                                <button
                                  type="button"
                                  className="clear-filters"
                                  onClick={() =>
                                    quitarArchivoRequisito(req.id_requisito)
                                  }
                                >
                                  Quitar
                                </button>
                              </>
                            )}
                          </div>

                          {errorReq && (
                            <small
                              style={{
                                display: "block",
                                marginTop: "6px",
                                color: "var(--sigc-danger)",
                              }}
                            >
                              {errorReq}
                            </small>
                          )}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}

              <div
                style={{
                  marginTop: "18px",
                  padding: "14px",
                  border: "1px dashed var(--color-border-input)",
                  borderRadius: "8px",
                }}
              >
                <strong style={{ fontSize: "11px", color: "var(--sigc-ink)" }}>
                  Documento complementario (opcional)
                </strong>
                <div
                  style={{
                    marginTop: "8px",
                    display: "flex",
                    flexWrap: "wrap",
                    alignItems: "center",
                    gap: "10px",
                  }}
                >
                  <input
                    type="file"
                    accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                    onChange={manejarArchivoComplementario}
                  />
                  {archivoComplementario && (
                    <>
                      <small style={{ color: "var(--sigc-green-dark)" }}>
                        {archivoComplementario.name} (
                        {formatearTamano(archivoComplementario.size)})
                      </small>
                      <button
                        type="button"
                        className="clear-filters"
                        onClick={() => setArchivoComplementario(null)}
                      >
                        Quitar
                      </button>
                    </>
                  )}
                </div>
                {erroresArchivo.complementario && (
                  <small
                    style={{
                      display: "block",
                      marginTop: "6px",
                      color: "var(--sigc-danger)",
                    }}
                  >
                    {erroresArchivo.complementario}
                  </small>
                )}
              </div>
            </section>

            <section
              className="tramite-card"
              style={{ minHeight: "auto", marginBottom: "20px" }}
            >
              <label
                style={{
                  display: "flex",
                  alignItems: "flex-start",
                  gap: "10px",
                  cursor: "pointer",
                  fontSize: "12px",
                }}
              >
                <input
                  type="checkbox"
                  checked={confirmacionEnvio}
                  onChange={(e) => setConfirmacionEnvio(e.target.checked)}
                  style={{ marginTop: "3px" }}
                />
                <span>
                  Confirmo que la información registrada y los documentos
                  adjuntos corresponden a mi solicitud y deseo presentarlos de
                  forma definitiva.
                </span>
              </label>

              {erroresCampo.confirmacion && (
                <small
                  style={{
                    display: "block",
                    marginTop: "8px",
                    color: "var(--sigc-danger)",
                  }}
                >
                  {erroresCampo.confirmacion}
                </small>
              )}

              <div className="detail-panel__footer" style={{ paddingTop: "18px" }}>
                <button
                  type="button"
                  className="secondary-button"
                  onClick={onBack}
                  disabled={enviando}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="search-button"
                  disabled={enviando}
                >
                  <span>{enviando ? "Enviando..." : "Enviar solicitud"}</span>
                </button>
              </div>
            </section>
          </form>
        </div>
      </main>
    </div>
  );
}

export default NuevaSolicitud;