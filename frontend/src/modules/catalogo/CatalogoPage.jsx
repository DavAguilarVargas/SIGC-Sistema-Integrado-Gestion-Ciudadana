
import { useEffect, useState } from "react";
import { api } from "../../api/http";
import "../../App.css";

function Icon({ name, size = 20 }) {
  const paths = {
    search: (
      <>
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-4-4" />
      </>
    ),
    building: (
      <>
        <rect x="4" y="3" width="16" height="18" rx="2" />
        <path d="M9 21v-4h6v4M8 8h2m4 0h2M8 12h2m4 0h2" />
      </>
    ),
    file: (
      <>
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
        <path d="M14 2v6h6M8 13h8m-8 4h8" />
      </>
    ),
    clock: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5l3 2" />
      </>
    ),
    wallet: (
      <>
        <rect x="3" y="5" width="18" height="15" rx="2" />
        <path d="M3 9h18M16 14h2" />
      </>
    ),
    shield: (
      <>
        <path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11z" />
        <path d="m9 12 2 2 4-4" />
      </>
    ),
    arrow: <path d="M5 12h14m-6-6 6 6-6 6" />,
    chevron: <path d="m9 18 6-6-6-6" />,
    close: <path d="m18 6-12 12M6 6l12 12" />,
    refresh: (
      <>
        <path d="M20 7v5h-5M4 17v-5h5" />
        <path d="M5.5 9a7 7 0 0 1 11.6-2L20 12M4 12l2.9 5a7 7 0 0 0 11.6-2" />
      </>
    ),
    info: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 11v5m0-8h.01" />
      </>
    ),
    check: <path d="m5 12 4 4L19 6" />,
    menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  };

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {paths[name] || paths.info}
    </svg>
  );
}

function formatearCosto(tramite) {
  if (!tramite.requiere_pago) {
    return "No requiere pago";
  }

  if (tramite.costo === null || tramite.costo === undefined) {
    return "Costo por confirmar";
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

function formatearPlazo(dias) {
  if (dias === null || dias === undefined) {
    return "Plazo no publicado";
  }

  return `${dias} ${Number(dias) === 1 ? "dÃ­a" : "dÃ­as"}`;
}

function nombreMecanismo(nombre) {
  const nombres = {
    CREDENCIALES_SIGC: "Credenciales del SIGC",
    CIUDADANIA_DIGITAL: "CiudadanÃ­a Digital",
  };

  return nombres[nombre] || nombre;
}

function CatalogoPage({ onInstitutionalAccess }) {
  const [instituciones, setInstituciones] = useState([]);
  const [institucionesLoading, setInstitucionesLoading] = useState(true);
  const [institucionesError, setInstitucionesError] = useState("");

  const [tramites, setTramites] = useState([]);
  const [tramitesLoading, setTramitesLoading] = useState(true);
  const [tramitesError, setTramitesError] = useState("");

  const [busqueda, setBusqueda] = useState("");
  const [idInstitucion, setIdInstitucion] = useState("");

  const [tramiteSeleccionado, setTramiteSeleccionado] = useState(null);
  const [detalleLoading, setDetalleLoading] = useState(false);
  const [detalleError, setDetalleError] = useState("");

  const [recarga, setRecarga] = useState(0);

  // Consultar las instituciones disponibles.
  useEffect(() => {
    const controller = new AbortController();

    async function cargarInstituciones() {
      setInstitucionesLoading(true);
      setInstitucionesError("");

      try {
        const { data } = await api.get("/catalogo/instituciones", {
          signal: controller.signal,
        });

        setInstituciones(Array.isArray(data.data) ? data.data : []);
      } catch (error) {
        if (!controller.signal.aborted) {
          setInstitucionesError(
            error.response?.data?.message ||
              "No fue posible cargar las instituciones."
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setInstitucionesLoading(false);
        }
      }
    }

    cargarInstituciones();

    return () => controller.abort();
  }, [recarga]);

  // Consultar trÃ¡mites y aplicar los filtros seleccionados.
  useEffect(() => {
    const controller = new AbortController();

    const temporizador = setTimeout(async () => {
      setTramitesLoading(true);
      setTramitesError("");

      try {
        const params = {};

        if (idInstitucion) {
          params.idInstitucion = idInstitucion;
        }

        if (busqueda.trim()) {
          params.busqueda = busqueda.trim();
        }

        const { data } = await api.get("/catalogo/tramites", {
          params,
          signal: controller.signal,
        });

        setTramites(Array.isArray(data.data) ? data.data : []);
      } catch (error) {
        if (!controller.signal.aborted) {
          setTramitesError(
            error.response?.data?.message ||
              "No fue posible consultar el catÃ¡logo. Intenta nuevamente."
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setTramitesLoading(false);
        }
      }
    }, 300);

    return () => {
      clearTimeout(temporizador);
      controller.abort();
    };
  }, [busqueda, idInstitucion, recarga]);

  // Consultar el detalle completo del trÃ¡mite seleccionado.
  useEffect(() => {
    if (!tramiteSeleccionado?.id_tramite) return;

    const controller = new AbortController();

    async function cargarDetalle() {
      setDetalleLoading(true);
      setDetalleError("");

      try {
        const { data } = await api.get(
          `/catalogo/tramites/${tramiteSeleccionado.id_tramite}`,
          { signal: controller.signal }
        );

        if (!data.data) {
          throw new Error("No se encontrÃ³ informaciÃ³n para este trÃ¡mite.");
        }

        setTramiteSeleccionado(data.data);
      } catch (error) {
        if (!controller.signal.aborted) {
          setDetalleError(
            error.response?.data?.message ||
              error.message ||
              "No fue posible cargar el detalle."
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setDetalleLoading(false);
        }
      }
    }

    cargarDetalle();

    return () => controller.abort();
    // Recargar el detalle cuando cambia el trámite seleccionado.
  }, [tramiteSeleccionado?.id_tramite]);

  // Permitir cerrar la ficha mediante la tecla Escape.
  useEffect(() => {
    function cerrarConEscape(event) {
      if (event.key === "Escape") {
        setTramiteSeleccionado(null);
      }
    }

    window.addEventListener("keydown", cerrarConEscape);

    return () => window.removeEventListener("keydown", cerrarConEscape);
  }, []);

  function limpiarFiltros() {
    setBusqueda("");
    setIdInstitucion("");
  }

  function reintentar() {
    setRecarga((actual) => actual + 1);
  }

  function abrirDetalle(tramite) {
    setTramiteSeleccionado(tramite);
    setDetalleLoading(true);
    setDetalleError("");
  }

  const hayFiltros = Boolean(busqueda.trim() || idInstitucion);

  return (
    <div className="app-shell">
      <div className="top-strip">
        <div className="container top-strip__inner">
          <span>SERVICIOS PÃšBLICOS Â· INFORMACIÃ“N CIUDADANA</span>
          <span className="top-strip__right">
            <span className="status-dot" />
            Portal de consulta pÃºblica
          </span>
        </div>
      </div>

      <header className="site-header">
        <div className="container site-header__inner">
          <a className="brand" href="#" aria-label="SIGC, inicio">
            <span className="brand-mark">S</span>
            <span className="brand-copy">
              <strong>SIGC</strong>
              <small>Sistema Integrado de GestiÃ³n Ciudadana</small>
            </span>
          </a>

          <nav className="main-nav" aria-label="NavegaciÃ³n principal">
            <a className="main-nav__link main-nav__link--active" href="#catalogo">
              TrÃ¡mites
            </a>
            <a className="main-nav__link" href="#orientacion">
              CÃ³mo funciona
            </a>
            <a className="main-nav__link" href="#informacion">
              InformaciÃ³n
            </a>
          </nav>

         <a
  className="header-action"
  href="#acceso-institucional"
  onClick={(event) => {
    event.preventDefault();
    onInstitutionalAccess?.();
  }}
>
  Acceso institucional
  <Icon name="arrow" size={16} />
</a>
        </div>
      </header>

      <main>
        <section className="hero">
          <div className="container hero__inner">
            <div className="hero__content">
              <div className="eyebrow">
                <span className="eyebrow__line" />
                PORTAL DE SERVICIOS CIUDADANOS
              </div>

              <h1>
                Tus gestiones pÃºblicas,
                <br />
                <span>mÃ¡s claras y accesibles.</span>
              </h1>

              <p className="hero__description">
                Encuentra informaciÃ³n sobre trÃ¡mites de instituciones
                pÃºblicas, consulta sus requisitos y conoce las condiciones
                publicadas para cada gestiÃ³n.
              </p>

              <a className="hero__link" href="#catalogo">
                Explorar trÃ¡mites
                <Icon name="arrow" size={17} />
              </a>
            </div>

            <div className="hero-art" aria-hidden="true">
              <div className="hero-art__orbit hero-art__orbit--one" />
              <div className="hero-art__orbit hero-art__orbit--two" />
              <div className="hero-art__center">
                <span className="hero-art__monogram">S</span>
                <span className="hero-art__caption">SIGC</span>
              </div>
              <div className="hero-art__label hero-art__label--top">
                <Icon name="file" size={17} />
                <span>InformaciÃ³n organizada</span>
              </div>
              <div className="hero-art__label hero-art__label--bottom">
                <Icon name="shield" size={17} />
                <span>Acceso ciudadano</span>
              </div>
              <span className="hero-art__spark hero-art__spark--one" />
              <span className="hero-art__spark hero-art__spark--two" />
            </div>
          </div>

          <div className="hero-bottom-line" />
        </section>

        <section className="catalog-section" id="catalogo">
          <div className="container">
            <div className="section-heading">
              <div>
                <div className="eyebrow eyebrow--dark">
                  <span className="eyebrow__line" />
                  DIRECTORIO DE SERVICIOS
                </div>
                <h2>Encuentra tu trÃ¡mite</h2>
                <p>
                  Busca por nombre o selecciona una instituciÃ³n para explorar
                  sus servicios.
                </p>
              </div>

              <div className="catalog-heading__note">
                <span className="catalog-heading__note-icon">
                  <Icon name="shield" size={19} />
                </span>
                <span>
                  <strong>Consulta informativa</strong>
                  <small>InformaciÃ³n sujeta a validaciÃ³n institucional</small>
                </span>
              </div>
            </div>

            <form
              className="search-panel"
              onSubmit={(event) => event.preventDefault()}
            >
              <label className="search-field">
                <span className="field-label">Nombre del trÃ¡mite</span>
                <span className="search-field__control">
                  <Icon name="search" size={20} />
                  <input
                    type="search"
                    value={busqueda}
                    onChange={(event) => setBusqueda(event.target.value)}
                    placeholder="Ej. licencia de funcionamiento"
                    maxLength={100}
                    aria-label="Buscar trÃ¡mite por nombre"
                  />
                </span>
              </label>

              <span className="search-panel__divider" />

              <label className="institution-field">
                <span className="field-label">InstituciÃ³n</span>
                <span className="institution-field__control">
                  <Icon name="building" size={19} />
                  <select
                    value={idInstitucion}
                    onChange={(event) => setIdInstitucion(event.target.value)}
                    disabled={institucionesLoading || instituciones.length === 0}
                    aria-label="Filtrar por instituciÃ³n"
                  >
                    <option value="">Todas las instituciones</option>
                    {instituciones.map((institucion) => (
                      <option
                        key={institucion.id_institucion}
                        value={institucion.id_institucion}
                      >
                        {institucion.nombre}
                      </option>
                    ))}
                  </select>
                </span>
              </label>

              <button
                className="search-button"
                type="submit"
                aria-label="Aplicar bÃºsqueda"
              >
                <Icon name="search" size={19} />
                <span>Buscar</span>
              </button>
            </form>

            <div className="results-toolbar">
              <div className="results-toolbar__left">
                <span className="results-title">TrÃ¡mites publicados</span>
                {!tramitesLoading && !tramitesError && (
                  <span className="result-count">{tramites.length}</span>
                )}
              </div>

              <div className="results-toolbar__right">
                <span className="results-source">
                  <span className="status-dot status-dot--soft" />
                  CatÃ¡logo institucional SIGC
                </span>

                {hayFiltros && (
                  <button
                    className="clear-filters"
                    type="button"
                    onClick={limpiarFiltros}
                  >
                    Limpiar filtros
                  </button>
                )}
              </div>
            </div>

            {institucionesError && (
              <div className="inline-notice" role="alert">
                <Icon name="info" size={19} />
                <span>{institucionesError}</span>
                <button type="button" onClick={reintentar}>
                  Reintentar
                </button>
              </div>
            )}

            {tramitesLoading && tramites.length === 0 && !tramitesError && (
              <div className="loading-state" role="status">
                <span className="loading-spinner" />
                <strong>Consultando el catÃ¡logo</strong>
                <span>Estamos obteniendo la informaciÃ³n disponible.</span>
              </div>
            )}

            {tramitesError && (
              <div className="empty-state empty-state--error" role="alert">
                <div className="empty-state__icon">
                  <Icon name="info" size={26} />
                </div>
                <span className="empty-state__eyebrow">SERVICIO NO DISPONIBLE</span>
                <h3>No pudimos consultar el catÃ¡logo</h3>
                <p>{tramitesError}</p>
                <button className="secondary-button" onClick={reintentar} type="button">
                  <Icon name="refresh" size={17} />
                  Intentar nuevamente
                </button>
              </div>
            )}

            {!tramitesLoading && !tramitesError && tramites.length === 0 && (
              <div className="empty-state">
                <div className="empty-state__illustration" aria-hidden="true">
                  <div className="empty-state__document">
                    <Icon name="file" size={34} />
                    <span />
                    <span />
                    <span />
                  </div>
                  <span className="empty-state__circle" />
                </div>

                <span className="empty-state__eyebrow">
                  {hayFiltros ? "SIN COINCIDENCIAS" : "CATÃLOGO INICIAL"}
                </span>

                <h3>
                  {hayFiltros
                    ? "No encontramos trÃ¡mites con esos criterios"
                    : "El catÃ¡logo se estÃ¡ preparando"}
                </h3>

                <p>
                  {hayFiltros
                    ? "Prueba con otro nombre o selecciona todas las instituciones para ampliar tu bÃºsqueda."
                    : "La conexiÃ³n con la plataforma estÃ¡ disponible, pero aÃºn no hay trÃ¡mites publicados para consulta. La informaciÃ³n se incorporarÃ¡ conforme sea validada por las instituciones responsables."}
                </p>

                {hayFiltros && (
                  <button
                    className="secondary-button"
                    type="button"
                    onClick={limpiarFiltros}
                  >
                    Limpiar bÃºsqueda
                    <Icon name="arrow" size={16} />
                  </button>
                )}
              </div>
            )}

            {tramites.length > 0 && (
              <div className={`tramite-grid ${tramitesLoading ? "tramite-grid--loading" : ""}`}>
                {tramites.map((tramite) => {
                  const esDemo = tramite.nombre?.includes("(DEMO)");

                  return (
                    <article className="tramite-card" key={tramite.id_tramite}>
                      <div className="tramite-card__top">
                        <span className="tramite-card__category">
                          <Icon name="file" size={15} />
                          TRÃMITE
                        </span>
                        {esDemo && (
                          <span className="demo-badge">DEMOSTRACIÃ“N</span>
                        )}
                      </div>

                      <span className="tramite-card__institution">
                        <Icon name="building" size={15} />
                        {tramite.institucion || "InstituciÃ³n pÃºblica"}
                      </span>

                      <h3>{tramite.nombre}</h3>

                      <p className="tramite-card__description">
                        {tramite.descripcion ||
                          "Consulta la informaciÃ³n disponible de este trÃ¡mite."}
                      </p>

                      <div className="tramite-card__metadata">
                        <div>
                          <Icon name="wallet" size={17} />
                          <span>{formatearCosto(tramite)}</span>
                        </div>
                        <div>
                          <Icon name="clock" size={17} />
                          <span>{formatearPlazo(tramite.plazo_dias)}</span>
                        </div>
                      </div>

                      <button
                        className="tramite-card__action"
                        type="button"
                        onClick={() => abrirDetalle(tramite)}
                      >
                        Consultar informaciÃ³n
                        <Icon name="arrow" size={17} />
                      </button>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        <section className="orientation-section" id="orientacion">
          <div className="container">
            <div className="orientation-heading">
              <div className="eyebrow eyebrow--dark">
                <span className="eyebrow__line" />
                ORIENTACIÃ“N CIUDADANA
              </div>
              <h2>InformaciÃ³n para tomar mejores decisiones</h2>
              <p>
                Consulta los datos publicados antes de iniciar una gestiÃ³n.
              </p>
            </div>

            <div className="orientation-grid">
              <article className="orientation-item">
                <span className="orientation-item__number">01</span>
                <span className="orientation-item__icon">
                  <Icon name="search" size={23} />
                </span>
                <h3>Encuentra</h3>
                <p>
                  Identifica el trÃ¡mite y la instituciÃ³n responsable de su
                  atenciÃ³n.
                </p>
              </article>

              <article className="orientation-item">
                <span className="orientation-item__number">02</span>
                <span className="orientation-item__icon">
                  <Icon name="file" size={23} />
                </span>
                <h3>InfÃ³rmate</h3>
                <p>
                  Revisa los requisitos y las condiciones registradas para
                  cada gestiÃ³n.
                </p>
              </article>

              <article className="orientation-item">
                <span className="orientation-item__number">03</span>
                <span className="orientation-item__icon">
                  <Icon name="shield" size={23} />
                </span>
                <h3>Verifica</h3>
                <p>
                  Consulta los mecanismos de autenticaciÃ³n y canales de
                  atenciÃ³n publicados.
                </p>
              </article>
            </div>
          </div>
        </section>

        <section className="information-band" id="informacion">
          <div className="container information-band__inner">
            <span className="information-band__icon">
              <Icon name="info" size={22} />
            </span>
            <div>
              <strong>InformaciÃ³n clara, con responsabilidad institucional.</strong>
              <p>
                El contenido de cada trÃ¡mite debe ser proporcionado y validado
                por la instituciÃ³n pÃºblica competente. Ante cualquier duda,
                prevalece la informaciÃ³n oficial de dicha instituciÃ³n.
              </p>
            </div>
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <div className="container site-footer__inner">
          <div className="brand brand--footer">
            <span className="brand-mark brand-mark--footer">S</span>
            <span className="brand-copy">
              <strong>SIGC</strong>
              <small>Sistema Integrado de GestiÃ³n Ciudadana</small>
            </span>
          </div>

          <p>
            Plataforma de consulta y acceso a servicios pÃºblicos.
          </p>

          <span className="site-footer__copyright">
            Prototipo acadÃ©mico Â· VersiÃ³n de desarrollo
          </span>
        </div>
      </footer>

      {tramiteSeleccionado && (
        <div
          className="modal-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setTramiteSeleccionado(null);
            }
          }}
        >
          <section
            className="detail-panel"
            role="dialog"
            aria-modal="true"
            aria-labelledby="detail-title"
          >
            <div className="detail-panel__header">
              <span className="detail-panel__eyebrow">
                INFORMACIÃ“N DEL TRÃMITE
              </span>
              <button
                type="button"
                className="icon-button"
                onClick={() => setTramiteSeleccionado(null)}
                aria-label="Cerrar detalle"
              >
                <Icon name="close" size={21} />
              </button>
            </div>

            {detalleLoading ? (
              <div className="loading-state loading-state--detail" role="status">
                <span className="loading-spinner" />
                <strong>Cargando informaciÃ³n</strong>
              </div>
            ) : detalleError ? (
              <div className="detail-error" role="alert">
                <Icon name="info" size={24} />
                <strong>No fue posible consultar el trÃ¡mite</strong>
                <p>{detalleError}</p>
              </div>
            ) : (
              <>
                <div className="detail-panel__title">
                  <span className="tramite-card__institution">
                    <Icon name="building" size={15} />
                    {tramiteSeleccionado.institucion || "InstituciÃ³n pÃºblica"}
                  </span>
                  <h2 id="detail-title">{tramiteSeleccionado.nombre}</h2>
                  <p>{tramiteSeleccionado.descripcion || "Sin descripciÃ³n publicada."}</p>
                </div>

                <div className="detail-facts">
                  <div className="detail-fact">
                    <Icon name="wallet" size={19} />
                    <span>
                      <small>Costo</small>
                      <strong>{formatearCosto(tramiteSeleccionado)}</strong>
                    </span>
                  </div>
                  <div className="detail-fact">
                    <Icon name="clock" size={19} />
                    <span>
                      <small>Plazo</small>
                      <strong>{formatearPlazo(tramiteSeleccionado.plazo_dias)}</strong>
                    </span>
                  </div>
                </div>

                <div className="detail-section">
                  <h3>
                    <Icon name="file" size={19} />
                    Requisitos
                  </h3>

                  {tramiteSeleccionado.requisitos?.length > 0 ? (
                    <ul className="requirement-list">
                      {tramiteSeleccionado.requisitos.map((requisito) => (
                        <li key={requisito.id_requisito}>
                          <span className="requirement-list__check">
                            <Icon name="check" size={15} />
                          </span>
                          <span>
                            <strong>{requisito.nombre}</strong>
                            <small>
                              {requisito.obligatorio ? "Obligatorio" : "Opcional"}
                            </small>
                            {requisito.descripcion && <p>{requisito.descripcion}</p>}
                            {requisito.observaciones && (
                              <p>{requisito.observaciones}</p>
                            )}
                          </span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="detail-muted">
                      No hay requisitos registrados para este trÃ¡mite.
                    </p>
                  )}
                </div>

                <div className="detail-section">
                  <h3>
                    <Icon name="shield" size={19} />
                    AutenticaciÃ³n
                  </h3>

                  {tramiteSeleccionado.mecanismos_autenticacion?.length > 0 ? (
                    <div className="mechanism-list">
                      {tramiteSeleccionado.mecanismos_autenticacion.map((mecanismo) => (
                        <div className="mechanism-item" key={mecanismo.id_mecanismo}>
                          <strong>{nombreMecanismo(mecanismo.nombre)}</strong>
                          {mecanismo.nivel_verificacion && (
                            <small>
                              Nivel de verificaciÃ³n: {mecanismo.nivel_verificacion}
                            </small>
                          )}
                          {mecanismo.descripcion && <p>{mecanismo.descripcion}</p>}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="detail-muted">
                      No hay mecanismos adicionales registrados para este trÃ¡mite.
                    </p>
                  )}
                </div>

                <div className="detail-section">
                  <h3>
                    <Icon name="building" size={19} />
                    Canales de atenciÃ³n
                  </h3>
                  <p className="detail-muted">
                    {tramiteSeleccionado.canales_atencion ||
                      "No se han publicado canales de atenciÃ³n."}
                  </p>
                </div>

                <div className="detail-disclaimer">
                  <Icon name="info" size={18} />
                  <p>
                    Verifica los requisitos, costos y condiciones vigentes
                    con la instituciÃ³n responsable antes de iniciar tu gestiÃ³n.
                  </p>
                </div>
              </>
            )}

            <div className="detail-panel__footer">
              <button
                type="button"
                className="secondary-button"
                onClick={() => setTramiteSeleccionado(null)}
              >
                Cerrar informaciÃ³n
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
export default CatalogoPage;
