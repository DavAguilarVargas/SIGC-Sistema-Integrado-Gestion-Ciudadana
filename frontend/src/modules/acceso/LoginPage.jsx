import { useState } from "react";
import "./LoginPage.css";

function LoginPage({ onBack, onLogin }) {
  const [identificador, setIdentificador] = useState("");
  const [contrasena, setContrasena] = useState("");
  const [mostrarContrasena, setMostrarContrasena] = useState(false);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState("");

  async function ingresar(event) {
    event.preventDefault();

    if (!identificador.trim() || !contrasena) {
      setError("Ingresa tu identificador y contraseña.");
      return;
    }

    setCargando(true);
    setError("");

    try {
      await onLogin({
        identificador: identificador.trim(),
        contrasena,
      });
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "No fue posible iniciar sesión. Verifica tu conexión e inténtalo nuevamente."
      );
    } finally {
      setCargando(false);
    }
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

          <span className="access-header__label">
            Plataforma institucional
          </span>
        </header>

        <section className="access-layout">
          <div className="access-intro">
            <div className="access-intro__decoration access-intro__decoration--one" />
            <div className="access-intro__decoration access-intro__decoration--two" />

            <span className="access-eyebrow">
              ACCESO INSTITUCIONAL
            </span>

            <h1>
              Una gestión pública
              <br />
              <span>más organizada.</span>
            </h1>

            <p className="access-intro__description">
              Accede a las funciones institucionales que han sido
              autorizadas para tu cuenta y contexto de trabajo.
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
            <div className="access-form-heading">
              <span className="access-form-heading__eyebrow">
                IDENTIFICACIÓN DE USUARIO
              </span>

              <h2>Bienvenido</h2>

              <p>
                Introduce tus credenciales para consultar los accesos
                habilitados para tu cuenta.
              </p>
            </div>

            <form className="access-form" onSubmit={ingresar}>
              <label className="access-field">
                <span>Usuario o correo electrónico</span>

                <input
                  type="text"
                  value={identificador}
                  onChange={(event) => setIdentificador(event.target.value)}
                  placeholder="Ingresa tu usuario o correo"
                  autoComplete="username"
                  maxLength={120}
                  required
                  disabled={cargando}
                />
              </label>

              <label className="access-field">
                <span>Contraseña</span>

                <span className="access-password">
                  <input
                    type={mostrarContrasena ? "text" : "password"}
                    value={contrasena}
                    onChange={(event) => setContrasena(event.target.value)}
                    placeholder="Ingresa tu contraseña"
                    autoComplete="current-password"
                    required
                    disabled={cargando}
                  />

                  <button
                    type="button"
                    onClick={() =>
                      setMostrarContrasena((actual) => !actual)
                    }
                    aria-label={
                      mostrarContrasena
                        ? "Ocultar contraseña"
                        : "Mostrar contraseña"
                    }
                    disabled={cargando}
                  >
                    {mostrarContrasena ? "Ocultar" : "Mostrar"}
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
                disabled={cargando}
              >
                {cargando ? "Verificando credenciales..." : "Ingresar a la plataforma"}
                <span aria-hidden="true">→</span>
              </button>
            </form>

            <div className="access-demo-notice">
              <span aria-hidden="true">ⓘ</span>

              <p>
                <strong>Acceso protegido.</strong>
                Las credenciales se verifican en el servidor.
                Los contextos y permisos disponibles son determinados
                por el SIGC.
              </p>
            </div>

            <button
              className="access-back"
              type="button"
              onClick={onBack}
              disabled={cargando}
            >
              ← Volver al portal ciudadano
            </button>
          </div>
        </section>

        <footer className="access-footer">
          <span>PROTOTIPO ACADÉMICO · VERSIÓN DE DESARROLLO</span>
          <span>SIGC © 2026</span>
        </footer>
      </div>
    </main>
  );
}

export default LoginPage;