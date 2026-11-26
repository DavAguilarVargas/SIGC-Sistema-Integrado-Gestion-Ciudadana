
import { useState } from "react";
import "./LoginPage.css";

const PERFILES = [
  {
    id: "funcionario",
    nombre: "Funcionario institucional",
    descripcion: "Gestión y atención de solicitudes",
    inicial: "F",
  },
  {
    id: "supervisor",
    nombre: "Supervisor institucional",
    descripcion: "Asignación y supervisión de gestiones",
    inicial: "S",
  },
  {
    id: "auditor",
    nombre: "Auditor",
    descripcion: "Consulta y revisión de trazabilidad",
    inicial: "A",
  },
];

function LoginPage({ onBack, onLogin }) {
  const [usuario, setUsuario] = useState("");
  const [password, setPassword] = useState("");
  const [perfil, setPerfil] = useState("funcionario");
  const [mostrarPassword, setMostrarPassword] = useState(false);

  function ingresar(event) {
    event.preventDefault();

    const perfilSeleccionado =
      PERFILES.find((item) => item.id === perfil) || PERFILES[0];

    onLogin?.({
      nombre: usuario.trim(),
      correo: usuario.trim().includes("@") ? usuario.trim() : "",
      rol: perfilSeleccionado.id,
      rolNombre: perfilSeleccionado.nombre,
      inicial: usuario.trim().charAt(0).toUpperCase(),
      esDemo: true,
    });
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
              ENTORNO DE DEMOSTRACIÓN
            </span>

            <h1>
              Una gestión pública
              <br />
              <span>más organizada.</span>
            </h1>

            <p className="access-intro__description">
              Espacio de trabajo para la gestión, atención y seguimiento
              de solicitudes ciudadanas desde una plataforma centralizada.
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
                  <small>Registro de operaciones</small>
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
                ACCESO AL SISTEMA
              </span>
              <h2>Bienvenido</h2>
              <p>
                Selecciona un perfil e ingresa al entorno de demostración.
              </p>
            </div>

            <form className="access-form" onSubmit={ingresar}>
              <fieldset className="access-profiles">
                <legend>Perfil de demostración</legend>

                <div className="access-profiles__grid">
                  {PERFILES.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      className={`access-profile ${
                        perfil === item.id ? "access-profile--active" : ""
                      }`}
                      onClick={() => setPerfil(item.id)}
                      aria-pressed={perfil === item.id}
                    >
                      <span className="access-profile__initial">
                        {item.inicial}
                      </span>

                      <span className="access-profile__content">
                        <strong>{item.nombre}</strong>
                        <small>{item.descripcion}</small>
                      </span>

                      <span className="access-profile__indicator" />
                    </button>
                  ))}
                </div>
              </fieldset>

              <label className="access-field">
                <span>Usuario de demostración</span>
                <input
                  type="text"
                  value={usuario}
                  onChange={(event) => setUsuario(event.target.value)}
                  placeholder="Ingresa un nombre de usuario"
                  autoComplete="off"
                  required
                />
              </label>

              <label className="access-field">
                <span>Contraseña de demostración</span>

                <span className="access-password">
                  <input
                    type={mostrarPassword ? "text" : "password"}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder="Ingresa cualquier contraseña"
                    autoComplete="new-password"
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
                  >
                    {mostrarPassword ? "Ocultar" : "Mostrar"}
                  </button>
                </span>
              </label>

              <button className="access-submit" type="submit">
                Ingresar a la plataforma
                <span aria-hidden="true">→</span>
              </button>
            </form>

            <div className="access-demo-notice">
              <span aria-hidden="true">ⓘ</span>
              <p>
                <strong>Acceso académico de demostración.</strong>
                No se validan credenciales ni se protege el acceso mediante
                autenticación real. Los datos y operaciones son simulados.
              </p>
            </div>

            <button
              className="access-back"
              type="button"
              onClick={onBack}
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
