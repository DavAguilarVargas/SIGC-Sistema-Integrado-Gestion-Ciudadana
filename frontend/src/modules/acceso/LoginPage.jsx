import { useState } from "react";
import { api } from "../../api/http";
import "./LoginPage.css";

function construirDatosUsuario(usuario, contextoActivo, permisos = []) {
  const nombre = usuario?.nombre_usuario || usuario?.correo || "Usuario";
  const rol = contextoActivo?.rol || "";
  const detalleContexto = [
    contextoActivo?.rol,
    contextoActivo?.institucion,
    contextoActivo?.unidad,
  ]
    .filter(Boolean)
    .join(" · ");

  return {
    id_usuario: usuario?.id_usuario,
    nombre,
    nombre_usuario: usuario?.nombre_usuario,
    correo: usuario?.correo || "",
    rol,
    rolNombre: detalleContexto || "Contexto activo",
    inicial: nombre.charAt(0).toUpperCase() || "U",
    contextoActivo,
    permisos,
  };
}

function LoginPage({ onBack, onLogin }) {
  const [identificador, setIdentificador] = useState("");
  const [contrasena, setContrasena] = useState("");
  const [mostrarPassword, setMostrarPassword] = useState(false);

  const [paso, setPaso] = useState("credenciales"); // "credenciales" | "contexto"
  const [usuarioAutenticado, setUsuarioAutenticado] = useState(null);
  const [contextos, setContextos] = useState([]);
  const [idUsuarioRolSeleccionado, setIdUsuarioRolSeleccionado] = useState("");

  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState("");

  async function activarContexto(idRol, usuarioBase = usuarioAutenticado) {
    setEnviando(true);
    setError("");

    try {
      const { data: payload } = await api.post("/acceso/contexto", {
        idUsuarioRol: Number(idRol),
      });

      if (!payload?.success || !payload?.data) {
        throw new Error(payload?.message || "No se pudo activar el contexto.");
      }

      const { usuario, contextoActivo, permisos } = payload.data;
      const datosUsuario = construirDatosUsuario(
        usuario || usuarioBase,
        contextoActivo,
        permisos
      );

      if (typeof onLogin === "function") {
        await onLogin(datosUsuario);
      }
    } catch (err) {
      setError(
        err?.response?.data?.message ||
          err?.message ||
          "No fue posible seleccionar el contexto."
      );
    } finally {
      setEnviando(false);
    }
  }

  async function manejarLogin(event) {
    event.preventDefault();
    if (!identificador.trim() || !contrasena) {
      setError("Ingresa tu identificador y contraseña.");
      return;
    }

    setEnviando(true);
    setError("");

    try {
      const { data: payload } = await api.post("/acceso/login", {
        identificador: identificador.trim(),
        contrasena,
      });

      if (!payload?.success || !payload?.data) {
        throw new Error(payload?.message || "No fue posible iniciar sesión.");
      }

      const { usuario, contextos: contextosDisponibles = [] } = payload.data;

      if (contextosDisponibles.length === 0) {
        throw new Error("La cuenta no tiene contextos activos.");
      }

      if (contextosDisponibles.length === 1) {
        const unico = contextosDisponibles[0];
        setUsuarioAutenticado(usuario);
        setContextos(contextosDisponibles);
        setIdUsuarioRolSeleccionado(String(unico.id_usuario_rol));
        await activarContexto(unico.id_usuario_rol, usuario);
        return;
      }

      setUsuarioAutenticado(usuario);
      setContextos(contextosDisponibles);
      setIdUsuarioRolSeleccionado(String(contextosDisponibles[0].id_usuario_rol));
      setPaso("contexto");
    } catch (err) {
      setError(
        err?.response?.data?.message ||
          err?.message ||
          "Credenciales incorrectas o cuenta no habilitada."
      );
    } finally {
      setEnviando(false);
    }
  }

  async function manejarConfirmarContexto(event) {
    event.preventDefault();
    if (!idUsuarioRolSeleccionado) {
      setError("Selecciona un contexto para continuar.");
      return;
    }
    await activarContexto(idUsuarioRolSeleccionado);
  }

  return (
    <main className="access-screen">
      <div className="access-container">
        <header className="access-header">
          <button
            className="access-brand"
            type="button"
            onClick={onBack}
            aria-label="Volver al portal ciudadano"
          >
            <span className="access-brand__symbol">S</span>

            <span className="access-brand__text">
              <strong>SIGC</strong>
              <small>Sistema Integrado de Gestión Ciudadana</small>
            </span>
          </button>

          <span className="access-header__label">Plataforma institucional</span>
        </header>

        <section className="access-layout">
          <div className="access-intro">
            <div className="access-intro__decoration access-intro__decoration--one" />
            <div className="access-intro__decoration access-intro__decoration--two" />

            <span className="access-eyebrow">ACCESO INSTITUCIONAL</span>

            <h1>
              Una gestión pública
              <br />
              <span>más organizada.</span>
            </h1>

            <p className="access-intro__description">
              Accede a las funciones institucionales que han sido autorizadas
              para tu cuenta y contexto de trabajo.
            </p>

            <div className="access-intro__features">
              <div>
                <span className="access-feature__number">01</span>
                <span>
                  <strong>Gestión</strong>
                  <small>Información organizada</small>
                </span>
              </div>

              <div>
                <span className="access-feature__number">02</span>
                <span>
                  <strong>Seguimiento</strong>
                  <small>Estados y responsables</small>
                </span>
              </div>

              <div>
                <span className="access-feature__number">03</span>
                <span>
                  <strong>Trazabilidad</strong>
                  <small>Operaciones vinculadas a usuarios</small>
                </span>
              </div>
            </div>

            <span className="access-intro__footer">
              SISTEMA INTEGRADO DE GESTIÓN CIUDADANA
            </span>
          </div>

          <div className="access-form-panel">
            {paso === "credenciales" ? (
              <>
                <div className="access-form-heading">
                  <span className="access-form-heading__eyebrow">
                    ACCESO AL SISTEMA
                  </span>
                  <h2>Iniciar sesión</h2>
                  <p>
                    Ingresa tu usuario o correo y contraseña registrados en el
                    sistema.
                  </p>
                </div>

                <form className="access-form" onSubmit={manejarLogin}>
                  <label className="access-field">
                    <span>Usuario o correo electrónico</span>
                    <input
                      type="text"
                      value={identificador}
                      onChange={(event) => setIdentificador(event.target.value)}
                      placeholder="Ej. funcionario o correo@institucion.gob"
                      autoComplete="username"
                      maxLength={120}
                      disabled={enviando}
                      required
                    />
                  </label>

                  <label className="access-field">
                    <span>Contraseña</span>

                    <span className="access-password">
                      <input
                        type={mostrarPassword ? "text" : "password"}
                        value={contrasena}
                        onChange={(event) => setContrasena(event.target.value)}
                        placeholder="Ingresa tu contraseña"
                        autoComplete="current-password"
                        disabled={enviando}
                        required
                      />

                      <button
                        type="button"
                        onClick={() => setMostrarPassword((actual) => !actual)}
                        aria-label={
                          mostrarPassword
                            ? "Ocultar contraseña"
                            : "Mostrar contraseña"
                        }
                        disabled={enviando}
                      >
                        {mostrarPassword ? "Ocultar" : "Mostrar"}
                      </button>
                    </span>
                  </label>

                  {error && (
                    <div className="access-alert" role="alert">
                      {error}
                    </div>
                  )}

                  <button
                    className="access-submit"
                    type="submit"
                    disabled={enviando}
                  >
                    {enviando ? "Verificando..." : "Continuar"}
                    <span aria-hidden="true">→</span>
                  </button>
                </form>

                <div className="access-demo-notice">
                  <span aria-hidden="true">ⓘ</span>
                  <p>
                    <strong>Acceso protegido.</strong> Las credenciales se
                    verifican en el servidor. Los contextos y permisos
                    disponibles son determinados por el SIGC.
                  </p>
                </div>
              </>
            ) : (
              <>
                <div className="access-form-heading">
                  <span className="access-form-heading__eyebrow">
                    CONTEXTO OPERATIVO
                  </span>
                  <h2>Selecciona tu contexto</h2>
                  <p>
                    Sesión iniciada como{" "}
                    <strong>
                      {usuarioAutenticado?.nombre_usuario ||
                        usuarioAutenticado?.correo}
                    </strong>
                    . Elige el rol y alcance para trabajar.
                  </p>
                </div>

                <form
                  className="access-form"
                  onSubmit={manejarConfirmarContexto}
                >
                  <fieldset className="access-profiles">
                    <legend>Contextos disponibles</legend>

                    <div className="access-profiles__grid">
                      {contextos.map((ctx) => {
                        const valor = String(ctx.id_usuario_rol);
                        const activo = idUsuarioRolSeleccionado === valor;
                        const subtitulo = [
                          ctx.alcance,
                          ctx.institucion,
                          ctx.unidad,
                        ]
                          .filter(Boolean)
                          .join(" · ");

                        return (
                          <button
                            key={ctx.id_usuario_rol}
                            type="button"
                            className={`access-profile ${
                              activo ? "access-profile--active" : ""
                            }`}
                            onClick={() => setIdUsuarioRolSeleccionado(valor)}
                            aria-pressed={activo}
                            disabled={enviando}
                          >
                            <span className="access-profile__initial">
                              {(ctx.rol || "C").charAt(0).toUpperCase()}
                            </span>

                            <span className="access-profile__content">
                              <strong>{ctx.rol}</strong>
                              <small>{subtitulo || "Contexto autorizado"}</small>
                            </span>

                            <span className="access-profile__indicator" />
                          </button>
                        );
                      })}
                    </div>
                  </fieldset>

                  {error && (
                    <div className="access-alert" role="alert">
                      {error}
                    </div>
                  )}

                  <button
                    className="access-submit"
                    type="submit"
                    disabled={enviando}
                  >
                    {enviando ? "Activando..." : "Ingresar a la plataforma"}
                    <span aria-hidden="true">→</span>
                  </button>

                  <button
                    type="button"
                    className="access-back"
                    onClick={() => {
                      setPaso("credenciales");
                      setError("");
                    }}
                    disabled={enviando}
                  >
                    ← Cambiar de cuenta
                  </button>
                </form>
              </>
            )}

            <button
              className="access-back"
              type="button"
              onClick={onBack}
              disabled={enviando}
            >
              ← Volver al portal ciudadano
            </button>
          </div>
        </section>

        <footer className="access-footer">
          <span>SIGC · PLATAFORMA INSTITUCIONAL</span>
          <span>SIGC © 2026</span>
        </footer>
      </div>
    </main>
  );
}

export default LoginPage;