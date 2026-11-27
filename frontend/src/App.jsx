import { useCallback, useEffect, useState } from "react";

import CatalogoPage from "./modules/catalogo/CatalogoPage";
import LoginPage from "./modules/acceso/LoginPage";
import ContextSelector from "./modules/acceso/ContextSelector";
import InstitutionalLayout from "./layouts/InstitutionalLayout";
import NuevaSolicitud from "./modules/ciudadano/NuevaSolicitud";
import SeguimientoPage from "./modules/ciudadano/SeguimientoPage";

import {
  iniciarSesion as iniciarSesionApi,
  consultarSesion,
  seleccionarContexto as seleccionarContextoApi,
  cerrarSesion as cerrarSesionApi,
} from "./modules/acceso/acceso.api";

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

async function aplicarAccesoConContexto(datos, aplicarDatosSesion) {
  const contextos = Array.isArray(datos?.contextos)
    ? datos.contextos
    : [];

  if (!datos?.contextoActivo) {
    const contextosInstitucionales = contextos.filter(
      esContextoInstitucional
    );

    if (contextosInstitucionales.length === 1) {
      const idUsuarioRol = Number(
        contextosInstitucionales[0].id_usuario_rol
      );

      if (!Number.isSafeInteger(idUsuarioRol) || idUsuarioRol <= 0) {
        throw new Error("El contexto institucional no tiene un identificador válido.");
      }

      const seleccion = await seleccionarContextoApi(idUsuarioRol);

      aplicarDatosSesion({
        ...seleccion,
        contextos,
      });

      return;
    }
  }

  aplicarDatosSesion(datos);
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

  const [tramiteSolicitud, setTramiteSolicitud] = useState(null);
  const [codigoSeguimientoInicial, setCodigoSeguimientoInicial] = useState("");

  // Aplicar los datos devueltos por el backend.
  // Si la respuesta no incluye contextos, se conserva
  // la lista que ya estaba cargada en el estado.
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

    setVista(
      esContextoInstitucional(contexto)
        ? "institucional"
        : "contextos"
    );
  }, []);

  // Consultar la cookie de sesión al cargar o recuperar la aplicación.
  const recuperarSesion = useCallback(async () => {
    try {
      const datos = await consultarSesion();

      await aplicarAccesoConContexto(datos, aplicarDatosSesion);
    } catch (error) {
      if (error.response?.status === 401) {
        // No existe una sesión válida.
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
  }, [aplicarDatosSesion]);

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

  // El reintento manual prepara la vista antes de consultar el servidor.
  function reintentarSesion() {
    setErrorInicial("");
    setVista("cargando");
    recuperarSesion();
  }

  function abrirAccesoInstitucional() {
    setErrorContexto("");
    setVista("login");
  }

  // Autenticación real mediante el servicio de acceso.
  async function ingresar(credenciales) {
    setErrorContexto("");

    const datos = await iniciarSesionApi(credenciales);

    await aplicarAccesoConContexto(datos, aplicarDatosSesion);
  }

  // Seleccionar un contexto autorizado por el backend.
  async function activarContexto(idUsuarioRol) {
    setContextoCargando(idUsuarioRol);
    setErrorContexto("");

    try {
      const datos = await seleccionarContextoApi(
        idUsuarioRol
      );

      aplicarDatosSesion(datos);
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

  // Cerrar la sesión también en el servidor.
  async function salir() {
    setErrorContexto("");

    try {
      await cerrarSesionApi();

      setUsuario(null);
      setContextos([]);
      setContextoActivo(null);
      setPermisos([]);

      setErrorInicial("");
      setVista("catalogo");
    } catch (error) {
      setErrorContexto(
        error.response?.data?.message ||
          "No fue posible confirmar el cierre de sesión. Comprueba la conexión e inténtalo nuevamente."
      );
    }
  }

  if (vista === "cargando") {
    return (
      <main className="access-screen">
        <div className="access-loading">
          Comprobando sesión...
        </div>
      </main>
    );
  }

  if (vista === "error") {
    return (
      <main className="access-screen">
        <section className="access-form-panel">
          <h1>No se pudo comprobar la sesión</h1>

          <p role="alert">
            {errorInicial}
          </p>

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

  if (vista === "login") {
    return (
      <LoginPage
        onBack={() => setVista("catalogo")}
        onLogin={ingresar}
      />
    );
  }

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

  if (vista === "nueva-solicitud" && tramiteSolicitud) {
    return (
      <NuevaSolicitud
        tramite={tramiteSolicitud}
        usuario={usuario}
        onBack={() => setVista("catalogo")}
        onCreated={(creada) => {
          const codigo =
            creada?.codigo_solicitud ||
            creada?.solicitud?.codigo_solicitud ||
            "";
          if (codigo) {
            setCodigoSeguimientoInicial(codigo);
          }
        }}
      />
    );
  }

  if (vista === "seguimiento") {
    return (
      <SeguimientoPage
        codigoInicial={codigoSeguimientoInicial}
        onBack={() => setVista("catalogo")}
      />
    );
  }

  return (
    <CatalogoPage
      onInstitutionalAccess={abrirAccesoInstitucional}
      onStartTramite={(tramite) => {
        setTramiteSolicitud(tramite);
        setVista("nueva-solicitud");
      }}
      onOpenSeguimiento={() => setVista("seguimiento")}
    />
  );
}

export default App;