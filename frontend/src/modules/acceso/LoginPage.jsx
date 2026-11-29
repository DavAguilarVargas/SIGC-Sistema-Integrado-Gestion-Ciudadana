import { useState } from "react";
import { api } from "../../api/http";
import "./LoginPage.css";

function construirDatosUsuario(usuario, contextoActivo, permisos = []) {
  const nombre =
    usuario?.ciudadano?.nombres
      ? `${usuario.ciudadano.nombres} ${usuario.ciudadano.apellidos || ""}`.trim()
      : usuario?.nombre_usuario || usuario?.correo || "Usuario";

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
    ciudadano: usuario?.ciudadano || null,
    rol,
    rolNombre: detalleContexto || "Contexto activo",
    inicial: nombre.charAt(0).toUpperCase() || "U",
    contextoActivo,
    permisos,
  };
}

function LoginPage({ onBack, onLogin }) {
  // Modos: "login" | "registro" | "ciudadania"
  const [modo, setModo] = useState("login");

  // Estados login tradicional (CU-03)
  const [identificador, setIdentificador] = useState("");
  const [contrasena, setContrasena] = useState("");
  const [mostrarPassword, setMostrarPassword] = useState(false);

  // Estados registro SEGIP (CU-02)
  const [regCi, setRegCi] = useState("");
  const [regComplemento, setRegComplemento] = useState("");
  const [regNombres, setRegNombres] = useState("");
  const [regApellidos, setRegApellidos] = useState("");
  const [regFechaNacimiento, setRegFechaNacimiento] = useState("");
  const [regCorreo, setRegCorreo] = useState("");
  const [regUsuario, setRegUsuario] = useState("");
  const [regContrasena, setRegContrasena] = useState("");

  // Estados Ciudadania Digital (CU-04)
  const [cdCi, setCdCi] = useState("");
  const [cdComplemento, setCdComplemento] = useState("");
  const [cdPin, setCdPin] = useState("123456");

  // Selector de contexto
  const [paso, setPaso] = useState("credenciales"); // "credenciales" | "contexto"
  const [usuarioAutenticado, setUsuarioAutenticado] = useState(null);
  const [contextos, setContextos] = useState([]);
  const [idUsuarioRolSeleccionado, setIdUsuarioRolSeleccionado] = useState("");

  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState("");
  const [avisoExito, setAvisoExito] = useState("");

  function cambiarModo(nuevoModo) {
    setModo(nuevoModo);
    setPaso("credenciales");
    setError("");
    setAvisoExito("");
  }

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

  async function procesarRespuestaAutenticacion(payload) {
    const {
      usuario,
      contextos: contextosDisponibles = [],
      contextoActivo,
      permisos,
    } = payload.data;

    if (contextoActivo) {
      const datosUsuario = construirDatosUsuario(
        usuario,
        contextoActivo,
        permisos
      );
      if (typeof onLogin === "function") {
        await onLogin(datosUsuario);
      }
      return;
    }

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
  }

  async function manejarLogin(event) {
    event.preventDefault();
    if (!identificador.trim() || !contrasena) {
      setError("Ingresa tu identificador y contraseña.");
      return;
    }

    setEnviando(true);
    setError("");
    setAvisoExito("");

    try {
      const { data: payload } = await api.post("/acceso/login", {
        identificador: identificador.trim(),
        contrasena,
      });

      if (!payload?.success || !payload?.data) {
        throw new Error(payload?.message || "No fue posible iniciar sesión.");
      }

      await procesarRespuestaAutenticacion(payload);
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

  async function manejarRegistroSegip(event) {
    event.preventDefault();
    setEnviando(true);
    setError("");
    setAvisoExito("");

    try {
      const { data: payload } = await api.post("/acceso/registro", {
        numero_documento: regCi.trim(),
        complemento: regComplemento.trim(),
        nombres: regNombres.trim(),
        apellidos: regApellidos.trim(),
        fecha_nacimiento: regFechaNacimiento,
        correo: regCorreo.trim(),
        nombre_usuario: regUsuario.trim(),
        contrasena: regContrasena,
      });

      if (!payload?.success || !payload?.data) {
        throw new Error(
          payload?.message || "No fue posible verificar tu identidad con SEGIP."
        );
      }

      setAvisoExito(
        payload.message || "Cuenta ciudadana verificada y registrada."
      );
      await procesarRespuestaAutenticacion(payload);
    } catch (err) {
      setError(
        err?.response?.data?.message ||
          err?.message ||
          "No se pudo completar la validación con SEGIP."
      );
    } finally {
      setEnviando(false);
    }
  }

  async function manejarCiudadaniaDigital(event) {
    event.preventDefault();
    if (!cdCi.trim()) {
      setError("Ingresa tu Cédula de Identidad para validar con Ciudadanía Digital.");
      return;
    }

    setEnviando(true);
    setError("");
    setAvisoExito("");

    try {
      const { data: payload } = await api.post("/acceso/ciudadania-digital", {
        numero_documento: cdCi.trim(),
        complemento: cdComplemento.trim(),
        pin_ciudadania: cdPin.trim(),
      });

      if (!payload?.success || !payload?.data) {
        throw new Error(
          payload?.message || "No fue posible autenticar con Ciudadanía Digital."
        );
      }

      await procesarRespuestaAutenticacion(payload);
    } catch (err) {
      setError(
        err?.response?.data?.message ||
          err?.message ||
          "No fue posible validar tu identidad en Ciudadanía Digital."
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

          <span className="access-header__label">Portal ciudadano e institucional</span>
        </header>

        <section className="access-layout">
          <div className="access-intro">
            <div className="access-intro__decoration access-intro__decoration--one" />
            <div className="access-intro__decoration access-intro__decoration--two" />

            <span className="access-eyebrow">IDENTIDAD Y ACCESO</span>

            <h1>
              Servicios públicos
              <br />
              <span>con respaldo digital.</span>
            </h1>

            <p className="access-intro__description">
              Inicia sesión con tu cuenta SIGC, regístrate validando tu Cédula de
              Identidad con SEGIP o ingresa mediante Ciudadanía Digital.
            </p>

            <div className="access-intro__features">
              <div>
                <span className="access-feature__number">01</span>
                <span>
                  <strong>Identidad SEGIP</strong>
                  <small>Contrastación de CI en el registro ciudadano</small>
                </span>
              </div>

              <div>
                <span className="access-feature__number">02</span>
                <span>
                  <strong>Ciudadanía Digital</strong>
                  <small>Homologación directa por Cédula de Identidad</small>
                </span>
              </div>

              <div>
                <span className="access-feature__number">03</span>
                <span>
                  <strong>Contexto y Trazabilidad</strong>
                  <small>Permisos diferenciados para ciudadano y entidad</small>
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
                <div
                  style={{
                    display: "flex",
                    gap: "8px",
                    marginBottom: "18px",
                    flexWrap: "wrap",
                  }}
                  role="tablist"
                  aria-label="Métodos de acceso"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={modo === "login"}
                    className={
                      modo === "login"
                        ? "access-submit"
                        : "access-back"
                    }
                    style={{
                      width: "auto",
                      padding: "8px 14px",
                      fontSize: "12px",
                      marginTop: 0,
                    }}
                    onClick={() => cambiarModo("login")}
                    disabled={enviando}
                  >
                    Iniciar sesión
                  </button>

                  <button
                    type="button"
                    role="tab"
                    aria-selected={modo === "registro"}
                    className={
                      modo === "registro"
                        ? "access-submit"
                        : "access-back"
                    }
                    style={{
                      width: "auto",
                      padding: "8px 14px",
                      fontSize: "12px",
                      marginTop: 0,
                    }}
                    onClick={() => cambiarModo("registro")}
                    disabled={enviando}
                  >
                    Crear cuenta (SEGIP)
                  </button>

                  <button
                    type="button"
                    role="tab"
                    aria-selected={modo === "ciudadania"}
                    className={
                      modo === "ciudadania"
                        ? "access-submit"
                        : "access-back"
                    }
                    style={{
                      width: "auto",
                      padding: "8px 14px",
                      fontSize: "12px",
                      marginTop: 0,
                    }}
                    onClick={() => cambiarModo("ciudadania")}
                    disabled={enviando}
                  >
                    Ciudadanía Digital
                  </button>
                </div>

                {modo === "login" && (
                  <>
                    <div className="access-form-heading">
                      <span className="access-form-heading__eyebrow">
                        CREDENCIALES SIGC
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
                          placeholder="Ej. ciudadano o correo@ejemplo.com"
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
                  </>
                )}

                {modo === "registro" && (
                  <>
                    <div className="access-form-heading">
                      <span className="access-form-heading__eyebrow">
                        VALIDACIÓN CIVIL SEGIP
                      </span>
                      <h2>Registro ciudadano</h2>
                      <p>
                        Contrastamos tu Cédula de Identidad con SEGIP antes de
                        habilitar tu cuenta ciudadana.
                      </p>
                    </div>

                    <form className="access-form" onSubmit={manejarRegistroSegip}>
                      <div
                        style={{
                          display: "grid",
                          gridTemplateColumns: "2fr 1fr",
                          gap: "10px",
                        }}
                      >
                        <label className="access-field">
                          <span>Cédula de Identidad (CI) *</span>
                          <input
                            type="text"
                            value={regCi}
                            onChange={(e) => setRegCi(e.target.value)}
                            placeholder="Ej. 8349201"
                            disabled={enviando}
                            required
                          />
                        </label>

                        <label className="access-field">
                          <span>Complemento</span>
                          <input
                            type="text"
                            value={regComplemento}
                            onChange={(e) => setRegComplemento(e.target.value)}
                            placeholder="Opcional"
                            maxLength={3}
                            disabled={enviando}
                          />
                        </label>
                      </div>

                      <div
                        style={{
                          display: "grid",
                          gridTemplateColumns: "1fr 1fr",
                          gap: "10px",
                        }}
                      >
                        <label className="access-field">
                          <span>Nombres *</span>
                          <input
                            type="text"
                            value={regNombres}
                            onChange={(e) => setRegNombres(e.target.value)}
                            placeholder="Ej. Camila Fernanda"
                            disabled={enviando}
                            required
                          />
                        </label>

                        <label className="access-field">
                          <span>Apellidos *</span>
                          <input
                            type="text"
                            value={regApellidos}
                            onChange={(e) => setRegApellidos(e.target.value)}
                            placeholder="Ej. Mendoza Quispe"
                            disabled={enviando}
                            required
                          />
                        </label>
                      </div>

                      <div
                        style={{
                          display: "grid",
                          gridTemplateColumns: "1fr 1fr",
                          gap: "10px",
                        }}
                      >
                        <label className="access-field">
                          <span>Fecha de nacimiento *</span>
                          <input
                            type="date"
                            value={regFechaNacimiento}
                            onChange={(e) => setRegFechaNacimiento(e.target.value)}
                            disabled={enviando}
                            required
                          />
                        </label>

                        <label className="access-field">
                          <span>Usuario (opcional)</span>
                          <input
                            type="text"
                            value={regUsuario}
                            onChange={(e) => setRegUsuario(e.target.value)}
                            placeholder="Se genera si lo dejas vacío"
                            disabled={enviando}
                          />
                        </label>
                      </div>

                      <label className="access-field">
                        <span>Correo electrónico *</span>
                        <input
                          type="email"
                          value={regCorreo}
                          onChange={(e) => setRegCorreo(e.target.value)}
                          placeholder="ciudadano@ejemplo.com"
                          disabled={enviando}
                          required
                        />
                      </label>

                      <label className="access-field">
                        <span>Contraseña (mínimo 8 caracteres) *</span>
                        <input
                          type="password"
                          value={regContrasena}
                          onChange={(e) => setRegContrasena(e.target.value)}
                          placeholder="Crea una contraseña segura"
                          minLength={8}
                          disabled={enviando}
                          required
                        />
                      </label>

                      {error && (
                        <div className="access-alert" role="alert">
                          {error}
                        </div>
                      )}

                      {avisoExito && (
                        <div className="access-demo-notice" role="status">
                          <p>{avisoExito}</p>
                        </div>
                      )}

                      <button
                        className="access-submit"
                        type="submit"
                        disabled={enviando}
                      >
                        {enviando
                          ? "Contrastando con SEGIP..."
                          : "Verificar con SEGIP y crear cuenta"}
                        <span aria-hidden="true">→</span>
                      </button>
                    </form>
                  </>
                )}

                {modo === "ciudadania" && (
                  <>
                    <div className="access-form-heading">
                      <span className="access-form-heading__eyebrow">
                        AUTENTICACIÓN FEDERADA (AGETIC)
                      </span>
                      <h2>Ciudadanía Digital</h2>
                      <p>
                        Ingresa con tu identidad digital. Si ya tienes cuenta
                        registrada en SIGC con tu CI, se vinculará
                        automáticamente.
                      </p>
                    </div>

                    <form
                      className="access-form"
                      onSubmit={manejarCiudadaniaDigital}
                    >
                      <div
                        style={{
                          display: "grid",
                          gridTemplateColumns: "2fr 1fr",
                          gap: "10px",
                        }}
                      >
                        <label className="access-field">
                          <span>Cédula de Identidad (CI) *</span>
                          <input
                            type="text"
                            value={cdCi}
                            onChange={(e) => setCdCi(e.target.value)}
                            placeholder="Ej. 8349201"
                            disabled={enviando}
                            required
                          />
                        </label>

                        <label className="access-field">
                          <span>Complemento</span>
                          <input
                            type="text"
                            value={cdComplemento}
                            onChange={(e) => setCdComplemento(e.target.value)}
                            placeholder="Opcional"
                            maxLength={3}
                            disabled={enviando}
                          />
                        </label>
                      </div>

                      <label className="access-field">
                        <span>PIN de verificación Ciudadanía Digital *</span>
                        <input
                          type="password"
                          value={cdPin}
                          onChange={(e) => setCdPin(e.target.value)}
                          placeholder="PIN demo: 123456"
                          disabled={enviando}
                          required
                        />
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
                        {enviando
                          ? "Validando Ciudadanía Digital..."
                          : "Ingresar con Ciudadanía Digital"}
                        <span aria-hidden="true">→</span>
                      </button>
                    </form>

                    <div className="access-demo-notice">
                      <span aria-hidden="true">ⓘ</span>
                      <p>
                        <strong>Homologación por CI:</strong> Si aún no
                        registraste tu cuenta en SIGC, completa primero el
                        registro validado con SEGIP.
                      </p>
                    </div>
                  </>
                )}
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