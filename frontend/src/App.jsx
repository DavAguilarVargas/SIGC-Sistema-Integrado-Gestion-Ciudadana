
import { useCallback, useEffect, useState } from "react";

import CatalogoPage from "./modules/catalogo/CatalogoPage";
import LoginPage from "./modules/acceso/LoginPage";
import ContextSelector from "./modules/acceso/ContextSelector";
import InstitutionalLayout from "./layouts/InstitutionalLayout";
import NuevaSolicitud from "./modules/ciudadano/NuevaSolicitud";
import PanelCiudadano from "./modules/ciudadano/PanelCiudadano";
import { listarSolicitudes } from "./modules/ciudadano/ciudadano.api";

import {
  iniciarSesion as iniciarSesionApi,
  consultarSesion,
  seleccionarContexto as seleccionarContextoApi,
  cerrarSesion as cerrarSesionApi,
} from "./modules/acceso/acceso.api";

const ROL_CIUDADANO = "CIUDADANO";

const ROLES_INSTITUCIONALES = [
  "FUNCIONARIO_INSTITUCIONAL",
  "SUPERVISOR_INSTITUCIONAL",
  "AUDITOR",
  "ADMINISTRADOR_SIGC",
];

const ETIQUETAS_ROLES = {
  FUNCIONARIO_INSTITUCIONAL: "Funcionario institucional",
  SUPERVISOR_INSTITUCIONAL: "Supervisor institucional",
  AUDITOR: "Auditor",
  ADMINISTRADOR_SIGC: "Administrador SIGC",
};

function esContextoInstitucional(contexto) {
  return ROLES_INSTITUCIONALES.includes(contexto?.rol);
}

function esContextoCiudadano(contexto) {
  return contexto?.rol === ROL_CIUDADANO;
}

function prepararUsuarioInstitucional(usuario, contexto) {
  const nombre =
    usuario?.nombre_usuario ||
    usuario?.correo ||
    "Usuario institucional";

  const nombreRol =
    ETIQUETAS_ROLES[contexto?.rol] ||
    contexto?.descripcion_rol ||
    contexto?.descripcion ||
    "Perfil institucional";

  const detalleAmbito = [
    contexto?.unidad,
    contexto?.institucion,
  ]
    .filter(Boolean)
    .join(" · ");

  return {
    ...usuario,
    nombre,
    inicial: nombre.charAt(0).toUpperCase(),
    rol: contexto?.rol || null,
    rolNombre: detalleAmbito
      ? `${nombreRol} · ${detalleAmbito}`
      : nombreRol,
  };
}

function App() {
  const [vista, setVista] = useState("cargando");

  const [usuario, setUsuario] = useState(null);
  const [contextos, setContextos] = useState([]);
  const [contextoActivo, setContextoActivo] = useState(null);
  const [permisos, setPermisos] = useState([]);

  const [contextoCargando, setContextoCargando] = useState(null);
  const [errorContexto, setErrorContexto] = useState("");
  const [errorInicial, setErrorInicial] = useState("");

  const [solicitudes, setSolicitudes] = useState([]);

  // Indica qué tipo de acceso está intentando realizar el usuario.
  const [destinoAcceso, setDestinoAcceso] = useState("ciudadano");

  // Conserva el trámite seleccionado antes del login.
  const [tramiteSolicitud, setTramiteSolicitud] = useState(null);

  const [codigoSeguimientoInicial, setCodigoSeguimientoInicial] =
    useState("");

  // Sección del panel ciudadano con la que se abre (inicio, solicitudes...).
  const [seccionCiudadano, setSeccionCiudadano] = useState("inicio");

  // Aplicar los datos devueltos por el backend.
  const aplicarDatosSesion = useCallback((datos) => {
    if (!datos?.usuario) {
      throw new Error(
        "La respuesta del servidor no contiene los datos del usuario."
      );
    }

    const contexto = datos.contextoActivo || null;

    setUsuario(datos.usuario);

    setContextos((actuales) =>
      Array.isArray(datos.contextos)
        ? datos.contextos
        : actuales
    );

    setContextoActivo(contexto);

    setPermisos(
      Array.isArray(datos.permisos)
        ? datos.permisos
        : []
    );

    setErrorContexto("");

    if (esContextoInstitucional(contexto)) {
      setVista("institucional");
    } else if (esContextoCiudadano(contexto)) {
      setSeccionCiudadano("inicio");
      setVista("ciudadano");
    } else {
      setVista("contextos");
    }
  }, []);

  // Seleccionar automáticamente el contexto adecuado cuando
  // solamente existe una opción válida para el acceso solicitado.
  const aplicarAccesoConContexto = useCallback(
    async (datos, preferencia = null) => {
      const contextosDisponibles = Array.isArray(datos?.contextos)
        ? datos.contextos
        : [];

      // Si el backend ya devuelve un contexto activo, respetarlo.
      if (datos?.contextoActivo) {
        aplicarDatosSesion(datos);
        return;
      }

      let contextosPreferidos = [];

      if (preferencia === "ciudadano") {
        contextosPreferidos = contextosDisponibles.filter(
          esContextoCiudadano
        );
      } else if (preferencia === "institucional") {
        contextosPreferidos = contextosDisponibles.filter(
          esContextoInstitucional
        );
      } else {
        // Al recuperar una sesión anterior, mantener el comportamiento
        // institucional cuando existe un único contexto institucional.
        const institucionales = contextosDisponibles.filter(
          esContextoInstitucional
        );

        const ciudadanos = contextosDisponibles.filter(
          esContextoCiudadano
        );

        if (institucionales.length === 1) {
          contextosPreferidos = institucionales;
        } else if (
          institucionales.length === 0 &&
          ciudadanos.length === 1
        ) {
          contextosPreferidos = ciudadanos;
        }
      }

      if (contextosPreferidos.length === 1) {
        const idUsuarioRol = Number(
          contextosPreferidos[0].id_usuario_rol
        );

        if (
          !Number.isSafeInteger(idUsuarioRol) ||
          idUsuarioRol <= 0
        ) {
          throw new Error(
            "El contexto seleccionado no tiene un identificador válido."
          );
        }

        const seleccion = await seleccionarContextoApi(idUsuarioRol);

        aplicarDatosSesion({
          ...seleccion,
          contextos: Array.isArray(seleccion?.contextos)
            ? seleccion.contextos
            : contextosDisponibles,
        });

        return;
      }

      // Si existen varias opciones, el usuario deberá elegir.
      aplicarDatosSesion({
        ...datos,
        contextos: contextosDisponibles,
      });
    },
    [aplicarDatosSesion]
  );

  // Recuperar una sesión existente.
  const recuperarSesion = useCallback(async () => {
    try {
      const datos = await consultarSesion();

      await aplicarAccesoConContexto(datos);
    } catch (error) {
      if (error.response?.status === 401) {
        setUsuario(null);
        setContextos([]);
        setContextoActivo(null);
        setPermisos([]);
        setVista("catalogo");
      } else {
        setErrorInicial(
          error.response?.data?.message ||
            "No fue posible comprobar la sesión. Verifica que el servidor esté disponible."
        );

        setVista("error");
      }
    }
  }, [aplicarAccesoConContexto]);

  useEffect(() => {
    let cancelado = false;

    Promise.resolve().then(() => {
      if (!cancelado) {
        recuperarSesion();
      }
    });

    return () => {
      cancelado = true;
    };
  }, [recuperarSesion]);

  const cargarSolicitudes = useCallback(async () => {
    try {
      const data = await listarSolicitudes();

      const lista = Array.isArray(data)
      ? data
      : Array.isArray(data?.solicitudes)
        ? data.solicitudes
        : [];

      setSolicitudes(
        lista.map((solicitud) => ({
          ...solicitud,
          nombre_tramite: solicitud.tramite,
          codigo: solicitud.codigo_solicitud,
          estado: solicitud.estado_actual,
          fecha: solicitud.fecha_registro,
      }))
      );
    } catch (error) {
      console.error("Error al cargar solicitudes:", error);
      setSolicitudes([]);
    }
  }, []);

  useEffect(() => {
    if (vista === "ciudadano" && usuario && esContextoCiudadano(contextoActivo)) {
      cargarSolicitudes();
    }
  }, [vista, usuario, contextoActivo, cargarSolicitudes]);

  function reintentarSesion() {
    setErrorInicial("");
    setVista("cargando");
    recuperarSesion();
  }

  // Acceso institucional desde el catálogo.
  function abrirAccesoInstitucional() {
    setDestinoAcceso("institucional");
    setErrorContexto("");
    setVista("login");
  }

  // Acceso ciudadano.
  function abrirAccesoCiudadano() {
    setDestinoAcceso("ciudadano");
    setErrorContexto("");
    setVista("login");
  }

  // Autenticación.
  // Autenticación.
  async function ingresar(datosOcredenciales) {
    setErrorContexto("");

    const esUsuarioYaAutenticado =
      datosOcredenciales &&
      typeof datosOcredenciales === "object" &&
      !("identificador" in datosOcredenciales) &&
      ("id_usuario" in datosOcredenciales ||
        "contextoActivo" in datosOcredenciales);

    const datosNormalizados = esUsuarioYaAutenticado
      ? {
          usuario: datosOcredenciales,
          contextoActivo: datosOcredenciales.contextoActivo || null,
          permisos: Array.isArray(datosOcredenciales.permisos)
            ? datosOcredenciales.permisos
            : [],
        }
      : await iniciarSesionApi(datosOcredenciales);

    await aplicarAccesoConContexto(
      datosNormalizados,
      destinoAcceso
    );
  }

  // Activar un contexto seleccionado manualmente.
  async function activarContexto(idUsuarioRol) {
    setContextoCargando(idUsuarioRol);
    setErrorContexto("");

    try {
      const datos = await seleccionarContextoApi(
        idUsuarioRol
      );

      aplicarDatosSesion({
        ...datos,
        contextos: Array.isArray(datos?.contextos)
          ? datos.contextos
          : contextos,
      });
    } catch (error) {
      setErrorContexto(
        error.response?.data?.message ||
          "No fue posible activar el contexto seleccionado."
      );

      if (error.response?.status === 401) {
        setUsuario(null);
        setContextos([]);
        setContextoActivo(null);
        setPermisos([]);
        setVista("login");
      }
    } finally {
      setContextoCargando(null);
    }
  }

  // Cerrar sesión.
  async function salir() {
    setErrorContexto("");

    try {
      await cerrarSesionApi();

      setUsuario(null);
      setContextos([]);
      setContextoActivo(null);
      setPermisos([]);

      setTramiteSolicitud(null);
      setCodigoSeguimientoInicial("");

      setErrorInicial("");
      setDestinoAcceso("ciudadano");
      setVista("catalogo");
    } catch (error) {
      setErrorContexto(
        error.response?.data?.message ||
          "No fue posible confirmar el cierre de sesión. Comprueba la conexión e inténtalo nuevamente."
      );
    }
  }

  // El ciudadano selecciona un trámite desde el catálogo.
  function iniciarTramite(tramite) {
    setTramiteSolicitud(tramite);

    if (esContextoCiudadano(contextoActivo)) {
      setVista("nueva-solicitud");
      return;
    }

    setDestinoAcceso("ciudadano");
    setVista("login");
  }

  // Volver al panel ciudadano, opcionalmente en una sección concreta.
  function abrirPanelCiudadano(seccion = "inicio") {
    setSeccionCiudadano(seccion);
    setVista("ciudadano");
  }

  // Abrir el catálogo desde el panel ciudadano.
  function abrirCatalogoCiudadano() {
    setVista("catalogo");
  }

  // Continuar con el trámite que se había seleccionado antes del login.
  function continuarTramitePendiente() {
    if (tramiteSolicitud) {
      setVista("nueva-solicitud");
    } else {
      setVista("catalogo");
    }
  }

  // Pantalla de carga.
  if (vista === "cargando") {
    return (
      <main className="access-screen">
        <div className="access-loading">
          Comprobando sesión...
        </div>
      </main>
    );
  }

  // Error de conexión o recuperación de sesión.
  if (vista === "error") {
    return (
      <main className="access-screen">
        <section className="access-form-panel">
          <h1>No se pudo comprobar la sesión</h1>

          <p role="alert">{errorInicial}</p>

          <button
            className="access-submit"
            type="button"
            onClick={reintentarSesion}
          >
            Reintentar
          </button>

          <button
            className="access-back"
            type="button"
            onClick={() => setVista("catalogo")}
          >
            Volver al portal ciudadano
          </button>
        </section>
      </main>
    );
  }

  // Login compartido.
  if (vista === "login") {
    return (
      <LoginPage
        onBack={() => setVista("catalogo")}
        onLogin={ingresar}
      />
    );
  }

  // Selector de contextos.
  if (vista === "contextos" && usuario) {
    return (
      <ContextSelector
        usuario={usuario}
        contextos={contextos}
        cargandoId={contextoCargando}
        error={errorContexto}
        onSelect={activarContexto}
        onLogout={salir}
      />
    );
  }

  // Espacio institucional.
  if (
    vista === "institucional" &&
    usuario &&
    esContextoInstitucional(contextoActivo)
  ) {
    return (
      <InstitutionalLayout
        usuario={prepararUsuarioInstitucional(
          usuario,
          contextoActivo
        )}
        permisos={permisos}
        error={errorContexto}
        onLogout={salir}
      />
    );
  }

  // Panel principal del ciudadano.
  if (
    vista === "ciudadano" &&
    usuario &&
    esContextoCiudadano(contextoActivo)
  ) {
    return (
      <PanelCiudadano
        usuario={usuario}
        solicitudes={solicitudes}
        onNewTramite={abrirCatalogoCiudadano}
        onOpenCatalogo={abrirCatalogoCiudadano}
        onContinueTramite={continuarTramitePendiente}
        onLogout={salir}
        seccionInicial={seccionCiudadano}
        codigoSeguimientoInicial={codigoSeguimientoInicial}
      />
    );
  }

  

  // Formulario de nueva solicitud.
  if (
    vista === "nueva-solicitud" &&
    tramiteSolicitud &&
    usuario &&
    esContextoCiudadano(contextoActivo)
  ) {
    return (
      <NuevaSolicitud
        tramite={tramiteSolicitud}
        usuario={usuario}
        onBack={() => setVista("ciudadano")}
        onCreated={(creada) => {
          const codigo =
            creada?.codigo_solicitud ||
            creada?.solicitud?.codigo_solicitud ||
            "";

          if (codigo) {
            setCodigoSeguimientoInicial(codigo);
          }
          // Al volver al panel, mostrar la solicitud recién creada.
          setSeccionCiudadano("solicitudes");
          cargarSolicitudes();
        }}
      />
    );
  }

  // Catálogo público.
  return (
    <CatalogoPage
      onInstitutionalAccess={abrirAccesoInstitucional}
      onCitizenAccess={abrirAccesoCiudadano}
      onStartTramite={iniciarTramite}
      onOpenSeguimiento={() => {
        if (esContextoCiudadano(contextoActivo)) {
          abrirPanelCiudadano("solicitudes");
        } else {
          setDestinoAcceso("ciudadano");
          setVista("login");
        }
      }}
    />
  );
}

export default App;
