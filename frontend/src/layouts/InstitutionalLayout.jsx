import { useEffect, useState } from "react";
import { api } from "../api/http";
import AtencionPage from "../modules/atencion/AtencionPage";
import CiudadanoPage from "../modules/ciudadano/CiudadanoPage";
import AuditoriaPage from "../modules/auditoria/AuditoriaPage";
import AdministracionPage from "../modules/administracion/AdministracionPage";
import "./InstitutionalLayout.css";

const MODULOS = {
  dashboard: {
    nombre: "Resumen",
    descripcion: "Vista general de la actividad institucional.",
    simbolo: "⌂",
  },
  mis_solicitudes: {
    nombre: "Mis solicitudes y pagos",
    descripcion:
      "Consulta el estado de tus solicitudes y paga tus órdenes de cobro vigentes.",
    simbolo: "▤",
  },
  solicitudes: {
    nombre: "Solicitudes",
    descripcion: "Consulta y gestión de solicitudes ciudadanas.",
    simbolo: "▤",
  },
  pagos: {
    nombre: "Pagos",
    descripcion: "Consulta del estado de pagos asociados a trámites.",
    simbolo: "Bs",
  },
  atencion: {
    nombre: "Atención",
    descripcion: "Seguimiento de la atención y gestión de solicitudes.",
    simbolo: "◷",
  },
  supervision: {
    nombre: "Supervisión",
    descripcion: "Asignación, reasignación y supervisión de gestiones.",
    simbolo: "◎",
  },
  auditoria: {
    nombre: "Auditoría",
    descripcion: "Consulta de eventos y trazabilidad de operaciones.",
    simbolo: "⌁",
  },
  administracion: {
    nombre: "Administración",
    descripcion:
      "Gestión de instituciones, usuarios, roles y configuración de la plataforma.",
    simbolo: "ADM",
  },
};

const MODULOS_POR_PERFIL = {
  CIUDADANO: ["dashboard", "mis_solicitudes"],
  FUNCIONARIO_INSTITUCIONAL: ["dashboard", "solicitudes", "atencion"],
  SUPERVISOR_INSTITUCIONAL: [
    "dashboard",
    "solicitudes",
    "atencion",
    "supervision",
  ],
  AUDITOR: ["dashboard", "auditoria"],
  ADMINISTRADOR_SIGC: ["dashboard", "administracion"],
};

const PERMISOS_POR_MODULO = {
  dashboard: [],
  mis_solicitudes: [],
  solicitudes: [
    "SOLICITUD_UNIDAD_CONSULTAR",
    "SOLICITUD_ASIGNADA_CONSULTAR",
    "SOLICITUD_INSTITUCION_CONSULTAR",
  ],
  pagos: [],
  atencion: [
    "DOCUMENTO_REVISION_REGISTRAR",
    "OBSERVACION_REGISTRAR",
    "CORRECCION_SOLICITAR",
    "ESTADO_SOLICITUD_ACTUALIZAR",
    "RESULTADO_GESTION_REGISTRAR",
  ],
  supervision: [
    "SOLICITUD_ASIGNAR",
    "SOLICITUD_REASIGNAR",
    "GESTION_SUPERVISAR",
    "REPORTE_GESTION_CONSULTAR",
    "CONTROL_TRAMITE_REGISTRAR",
    "INDICADOR_TRANSPARENCIA_CONSULTAR",
  ],
  auditoria: ["AUDITORIA_CONSULTAR"],
  administracion: [
    "INSTITUCION_ADMINISTRAR",
    "UNIDAD_ADMINISTRAR",
    "TRAMITE_ADMINISTRAR",
    "USUARIO_ADMINISTRAR",
    "ROL_ADMINISTRAR",
    "PERMISO_ADMINISTRAR",
    "USUARIO_ROL_ADMINISTRAR",
    "FUNCIONARIO_UNIDAD_ADMINISTRAR",
  ],
};

const METRICAS_VACIAS = [
  {
    etiqueta: "Solicitudes registradas",
    valor: "—",
    detalle: "Cargando desde base de datos",
    simbolo: "▤",
  },
  {
    etiqueta: "En gestión",
    valor: "—",
    detalle: "Cargando desde base de datos",
    simbolo: "◷",
  },
  {
    etiqueta: "Atendidas",
    valor: "—",
    detalle: "Cargando desde base de datos",
    simbolo: "✓",
  },
  {
    etiqueta: "Pendientes",
    valor: "—",
    detalle: "Cargando desde base de datos",
    simbolo: "!",
  },
];

function formatearTiempoRelativo(fechaIso) {
  if (!fechaIso) return "Reciente";
  const fecha = new Date(fechaIso);
  if (Number.isNaN(fecha.getTime())) return String(fechaIso);

  const diffMin = Math.floor((Date.now() - fecha.getTime()) / 60000);
  if (diffMin < 1) return "Hace un momento";
  if (diffMin < 60) return `Hace ${diffMin} min`;

  const diffHoras = Math.floor(diffMin / 60);
  if (diffHoras < 24) return `Hace ${diffHoras} h`;

  const diffDias = Math.floor(diffHoras / 24);
  if (diffDias < 7) return `Hace ${diffDias} d`;

  return fecha.toLocaleString("es-BO", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function Dashboard({ usuario, modulosVisibles, onNavigate }) {
  const nombre = usuario?.nombre?.trim() || "Usuario";
  const [resumen, setResumen] = useState({
    etiquetaAlcance: "Cargando indicadores...",
    metricas: METRICAS_VACIAS,
    actividad: [],
  });
  const [cargando, setCargando] = useState(true);
  const [errorResumen, setErrorResumen] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    setCargando(true);
    setErrorResumen("");

    api
      .get("/resumen", { signal: controller.signal })
      .then(({ data: payload }) => {
        if (payload?.success && payload.data) {
          setResumen(payload.data);
        } else {
          setErrorResumen(
            payload?.message || "No se pudieron cargar los indicadores."
          );
        }
      })
      .catch((err) => {
        if (err?.code === "ERR_CANCELED" || err?.name === "CanceledError") {
          return;
        }
        setErrorResumen(
          err?.response?.data?.message ||
            "No fue posible consultar los indicadores en tiempo real."
        );
      })
      .finally(() => {
        setCargando(false);
      });

    return () => controller.abort();
  }, [usuario?.id, usuario?.contextoActivo?.id_usuario_rol]);

  return (
    <div className="institutional-dashboard">
      <section className="institutional-welcome">
        <div>
          <span className="institutional-eyebrow">ESPACIO DE TRABAJO</span>

          <h2>Bienvenido, {nombre}</h2>

          <p>
            Desde este espacio puedes acceder a las funciones disponibles según
            tu perfil y contexto institucional activo.
          </p>
        </div>

        <div className="institutional-welcome__mark">
          <span>G</span>
          <small>Sistema integrado</small>
        </div>
      </section>

      {errorResumen && (
        <div className="access-alert" role="alert">
          {errorResumen}
        </div>
      )}

      <div className="institutional-section-heading">
        <div>
          <span className="institutional-eyebrow">INDICADORES</span>
          <h3>Resumen general</h3>
        </div>

        <span className="institutional-demo-label">
          {cargando ? "Actualizando..." : resumen.etiquetaAlcance}
        </span>
      </div>

      <section className="institutional-metrics">
        {resumen.metricas.map((metrica) => (
          <article className="institutional-metric" key={metrica.etiqueta}>
            <div className="institutional-metric__top">
              <span>{metrica.etiqueta}</span>
              <span className="institutional-metric__symbol">
                {metrica.simbolo}
              </span>
            </div>

            <strong>{metrica.valor}</strong>

            <small>{metrica.detalle}</small>
          </article>
        ))}
      </section>

      <div className="institutional-dashboard__columns">
        <section className="institutional-panel">
          <div className="institutional-panel__heading">
            <div>
              <span className="institutional-eyebrow">MOVIMIENTO</span>
              <h3>Actividad reciente</h3>
            </div>

            <span className="institutional-demo-label">PostgreSQL</span>
          </div>

          <div className="institutional-activity">
            {cargando ? (
              <p className="institutional-empty-text">
                Consultando movimientos recientes...
              </p>
            ) : resumen.actividad.length === 0 ? (
              <p className="institutional-empty-text">
                Aún no existen movimientos registrados en este alcance.
              </p>
            ) : (
              resumen.actividad.map((actividad, indice) => (
                <article
                  className="institutional-activity__item"
                  key={`${actividad.codigo}-${actividad.fecha}-${indice}`}
                >
                  <span className="institutional-activity__dot" />

                  <div>
                    <strong>{actividad.accion}</strong>
                    <p>
                      {actividad.codigo} · {actividad.modulo}
                    </p>
                    <small>{formatearTiempoRelativo(actividad.fecha)}</small>
                  </div>
                </article>
              ))
            )}
          </div>
        </section>

        <section className="institutional-panel institutional-shortcuts">
          <div className="institutional-panel__heading">
            <div>
              <span className="institutional-eyebrow">NAVEGACIÓN</span>
              <h3>Accesos disponibles</h3>
            </div>
          </div>

          {modulosVisibles
            .filter((id) => id !== "dashboard")
            .map((id) => (
              <button
                className="institutional-shortcut"
                type="button"
                key={id}
                onClick={() => onNavigate(id)}
              >
                <span className="institutional-shortcut__symbol">
                  {MODULOS[id].simbolo}
                </span>

                <span>
                  <strong>{MODULOS[id].nombre}</strong>
                  <small>{MODULOS[id].descripcion}</small>
                </span>

                <span className="institutional-shortcut__arrow">→</span>
              </button>
            ))}
        </section>
      </div>
    </div>
  );
}

function ModuloEnPreparacion({ modulo }) {
  return (
    <section className="institutional-module-placeholder">
      <div className="institutional-module-placeholder__icon">
        {modulo.simbolo}
      </div>

      <span className="institutional-eyebrow">MÓDULO INSTITUCIONAL</span>

      <h2>{modulo.nombre}</h2>

      <p>{modulo.descripcion}</p>

      <div className="institutional-module-placeholder__status">
        <span className="institutional-status-dot" />
        Sección preparada para su desarrollo funcional
      </div>
    </section>
  );
}

function InstitutionalLayout({ usuario, permisos = [], error, onLogout }) {
  const [moduloActivo, setModuloActivo] = useState("dashboard");

  const rolNormalizado = String(
    usuario?.rol || usuario?.contextoActivo?.rol || ""
  )
    .trim()
    .toUpperCase();
  const esCiudadano = rolNormalizado === "CIUDADANO";

  const listaPermisos =
    Array.isArray(permisos) && permisos.length > 0
      ? permisos
      : Array.isArray(usuario?.permisos)
      ? usuario.permisos
      : [];

  const permisosUsuario = new Set(
    listaPermisos
      .map((permiso) => (typeof permiso === "string" ? permiso : permiso?.nombre))
      .filter(Boolean)
  );

  const modulosPorPermisos = Object.entries(PERMISOS_POR_MODULO)
    .filter(([id, requeridos]) => {
      if (id === "dashboard") return true;
      if (id === "mis_solicitudes") return esCiudadano;
      if (id === "pagos") return false;
      return requeridos.some((permiso) => permisosUsuario.has(permiso));
    })
    .map(([id]) => id);

  const modulosVisibles =
    permisosUsuario.size > 0
      ? modulosPorPermisos
      : MODULOS_POR_PERFIL[rolNormalizado] || ["dashboard"];

  const moduloActivoVisible = modulosVisibles.includes(moduloActivo)
    ? moduloActivo
    : "dashboard";

  const moduloActual = MODULOS[moduloActivoVisible] || MODULOS.dashboard;

  const nombre = usuario?.nombre?.trim() || "Usuario";

  const inicial = usuario?.inicial || nombre.charAt(0).toUpperCase() || "U";

  function navegar(id) {
    if (modulosVisibles.includes(id)) {
      setModuloActivo(id);
    }
  }

  return (
    <div className="institutional-shell">
      <aside className="institutional-sidebar">
        <div className="institutional-brand">
          <div className="institutional-brand__symbol">S</div>

          <div>
            <strong>SIGC</strong>
            <small>Gestión ciudadana</small>
          </div>
        </div>

        <div className="institutional-sidebar__divider" />

        <div className="institutional-sidebar__label">PLATAFORMA INTERNA</div>

        <nav
          className="institutional-navigation"
          aria-label="Navegación institucional"
        >
          {modulosVisibles.map((id) => {
            const modulo = MODULOS[id];

            return (
              <button
                type="button"
                key={id}
                className={`institutional-navigation__item ${
                  moduloActivoVisible === id ? "is-active" : ""
                }`}
                onClick={() => navegar(id)}
                aria-current={moduloActivoVisible === id ? "page" : undefined}
              >
                <span className="institutional-navigation__symbol">
                  {modulo.simbolo}
                </span>

                <span>{modulo.nombre}</span>

                {moduloActivoVisible === id && (
                  <span className="institutional-navigation__indicator" />
                )}
              </button>
            );
          })}
        </nav>

        <div className="institutional-sidebar__footer">
          <span className="institutional-sidebar__footer-mark">SIGC</span>

          <p>
            Gestión Ciudadana
            <br />
            Plataforma integrada
          </p>
        </div>
      </aside>

      <div className="institutional-main">
        <header className="institutional-topbar">
          <div className="institutional-breadcrumb">
            <span>Plataforma</span>
            <span>/</span>
            <strong>{moduloActual.nombre}</strong>
          </div>

          <div className="institutional-user">
            <div className="institutional-user__details">
              <strong>{nombre}</strong>
              <small>{usuario?.rolNombre || rolNormalizado || "Usuario"}</small>
            </div>

            <div className="institutional-user__avatar">{inicial}</div>

            <button
              type="button"
              className="institutional-logout"
              onClick={onLogout}
            >
              Salir
            </button>
          </div>
        </header>

        <main className="institutional-content">
          {error && (
            <div className="access-alert" role="alert">
              {error}
            </div>
          )}
          <div className="institutional-page-heading">
            <div>
              <span className="institutional-eyebrow">
                SISTEMA INTEGRADO DE GESTIÓN CIUDADANA
              </span>

              <h1>{moduloActual.nombre}</h1>

              <p>{moduloActual.descripcion}</p>
            </div>

            <span className="institutional-environment">
              <span />
              CONECTADO
            </span>
          </div>

          {moduloActivoVisible === "dashboard" ? (
            <Dashboard
              usuario={usuario}
              modulosVisibles={modulosVisibles}
              onNavigate={navegar}
            />
          ) : moduloActivoVisible === "mis_solicitudes" ? (
            <CiudadanoPage usuario={usuario} />
          ) : moduloActivoVisible === "solicitudes" ||
            moduloActivoVisible === "atencion" ||
            moduloActivoVisible === "supervision" ? (
            <AtencionPage
              permisos={listaPermisos}
              rol={rolNormalizado}
              modoSupervision={moduloActivoVisible === "supervision"}
            />
          ) : moduloActivoVisible === "auditoria" ? (
            <AuditoriaPage />
          ) : moduloActivoVisible === "administracion" ? (
            <AdministracionPage />
          ) : (
            <ModuloEnPreparacion modulo={moduloActual} />
          )}
        </main>

        <footer className="institutional-footer">
          <span>SIGC · Sistema Integrado de Gestión Ciudadana</span>
          <span>PostgreSQL · Datos en tiempo real</span>
        </footer>
      </div>
    </div>
  );
}

export default InstitutionalLayout;