import { useState, useEffect } from "react";
import { api } from "../../api/http";
import ModalCiudadaniaDigital from "../../components/ModalCiudadaniaDigital";
import CapturaSelfieCI from "../../components/CapturaSelfieCI";
import "./LoginPage.css";

function construirDatosUsuario(usuario, contextoActivo, permisos = []) {
  const nombre = usuario?.ciudadano?.nombres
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

  // Modal Ciudadanía Digital (CU-04 + 2FA celular)
  const [modalCDAbierto, setModalCDAbierto] = useState(false);

  // Estados registro SEGIP + Biometría (CU-02)
  const [regCi, setRegCi] = useState("");
  const [regComplemento, setRegComplemento] = useState("");
  const [regNombres, setRegNombres] = useState("");
  const [regApellidos, setRegApellidos] = useState("");
  const [regFechaNacimiento, setRegFechaNacimiento] = useState("");
  const [regCorreo, setRegCorreo] = useState("");
  const [regCelular, setRegCelular] = useState("");
  const [regUsuario, setRegUsuario] = useState("");
  const [regContrasena, setRegContrasena] = useState("");
  const [captchaToken, setCaptchaToken] = useState("");

  // Paso 2 del registro: prueba de vida biométrica (Selfie + CI)
  const [pasoRegistro, setPasoRegistro] = useState("datos"); // "datos" | "biometria"
  const [idSolicitudRegistro, setIdSolicitudRegistro] = useState(null);

  // Selector de contexto
  const [paso, setPaso] = useState("credenciales"); // "credenciales" | "contexto"
  const [usuarioAutenticado, setUsuarioAutenticado] = useState(null);
  const [contextos, setContextos] = useState([]);
  const [idUsuarioRolSeleccionado, setIdUsuarioRolSeleccionado] = useState("");

  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState("");
  const [avisoExito, setAvisoExito] = useState("");

  // ============================================================
  // LIMPIEZA INMEDIATA DE DATOS SENSIBLES EN MEMORIA
  // ============================================================
  function limpiarDatosRegistro() {
    setRegCi("");
    setRegComplemento("");
    setRegNombres("");
    setRegApellidos("");
    setRegFechaNacimiento("");
    setRegCorreo("");
    setRegCelular("");
    setRegUsuario("");
    setRegContrasena("");
    setCaptchaToken("");
    setIdSolicitudRegistro(null);
    setPasoRegistro("datos");
  }

  // Limpiar memoria al salir/desmontar la vista
  useEffect(() => {
    return () => {
      limpiarDatosRegistro();
      setContrasena("");
    };
  }, []);

  function cambiarModo(nuevoModo) {
    if (modo === "registro" && nuevoModo !== "registro") {
      limpiarDatosRegistro();
    }
    setModo(nuevoModo);
    setPaso("credenciales");
    setError("");
    setAvisoExito("");
  }

  function manejarVolverPortal() {
    limpiarDatosRegistro();
    setContrasena("");
    if (typeof onBack === "function") {
      onBack();
    }
  }

  function cancelarVerificacionBiometrica() {
    setIdSolicitudRegistro(null);
    setPasoRegistro("datos");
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

      setContrasena("");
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

  // PASO 1 DEL REGISTRO: Validación SEGIP + vinculación de celular
  async function manejarRegistroSegip(event) {
    event.preventDefault();
    setEnviando(true);
    setError("");
    setAvisoExito("");

    try {
      const { data: payload } = await api.post("/acceso/registro/iniciar", {
        numero_documento: regCi.trim(),
        complemento: regComplemento.trim(),
        nombres: regNombres.trim(),
        apellidos: regApellidos.trim(),
        fecha_nacimiento: regFechaNacimiento,
        correo: regCorreo.trim(),
        celular: regCelular.trim(),
        nombre_usuario: regUsuario.trim(),
        contrasena: regContrasena,
        captcha_token: captchaToken || "dev-turnstile-token",
      });

      const idSolicitud =
        payload?.data?.id_solicitud || payload?.id_solicitud;

      if (!payload?.success || !idSolicitud) {
        throw new Error(
          payload?.message ||
            "No se pudo verificar la identidad con los datos ingresados."
        );
      }

      // Borramos contraseña de memoria apenas se crea la solicitud pendiente
      setRegContrasena("");
      setIdSolicitudRegistro(idSolicitud);
      setPasoRegistro("biometria");
      setAvisoExito(
        payload?.data?.mensaje ||
          payload?.message ||
          "Identidad SEGIP validada. Toma una fotografía en vivo sosteniendo tu Cédula de Identidad."
      );
    } catch (err) {
      setError(
        err?.response?.data?.message ||
          err?.message ||
          "No se pudo verificar la identidad con los datos ingresados."
      );
    } finally {
      setEnviando(false);
    }
  }

  // PASO 2 DEL REGISTRO: Confirmación biométrica (Selfie + CI)
  async function manejarConfirmarBiometria(fotoBlob) {
    setEnviando(true);
    setError("");

    try {
      const formData = new FormData();
      formData.append("id_solicitud", idSolicitudRegistro);
      formData.append("selfie_ci", fotoBlob, "verificacion_biometrica.jpg");

      const { data: payload } = await api.post(
        "/acceso/registro/confirmar",
        formData,
        { headers: { "Content-Type": "multipart/form-data" } }
      );

      if (!payload?.success || !payload?.data) {
        throw new Error(
          payload?.message ||
            "No fue posible verificar la captura biométrica."
        );
      }

      limpiarDatosRegistro();
      setAvisoExito(payload.message);
      await procesarRespuestaAutenticacion(payload);
    } catch (err) {
      setError(
        err?.response?.data?.message ||
          err?.message ||
          "No fue posible completar la verificación biométrica."
      );
      if (err?.response?.status === 410) {
        cancelarVerificacionBiometrica();
      }
    } finally {
      setEnviando(false);
    }
  }

  // PASO 1 CIUDADANÍA DIGITAL: Valida padrón + registro en BD + envía PIN al celular
  async function manejarPrevalidarCiudadaniaDigital(payload) {
    try {
      const { data: respuesta } = await api.post(
        "/acceso/ciudadania-digital/iniciar",
        payload
      );

      if (!respuesta?.success || !respuesta?.data?.id_desafio) {
        throw new Error(
          respuesta?.message ||
            "No se pudo verificar la identidad con Ciudadanía Digital."
        );
      }

      return respuesta.data;
    } catch (err) {
      throw new Error(
        err?.response?.data?.message ||
          err?.message ||
          "No fue posible validar tu identidad en Ciudadanía Digital."
      );
    }
  }

  // PASO 2 CIUDADANÍA DIGITAL: Confirma PIN OTP enviado al celular
  async function manejarAutorizarCiudadaniaDigital(payloadOtp) {
    try {
      const { data: respuesta } = await api.post(
        "/acceso/ciudadania-digital/confirmar",
        payloadOtp
      );

      if (!respuesta?.success || !respuesta?.data) {
        throw new Error(
          respuesta?.message || "Código de verificación incorrecto."
        );
      }

      setModalCDAbierto(false);
      await procesarRespuestaAutenticacion(respuesta);
    } catch (err) {
      const error = new Error(
        err?.response?.data?.message ||
          err?.message ||
          "No fue posible confirmar el código."
      );
      error.status = err?.response?.status;
      throw error;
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
            onClick={manejarVolverPortal}
            aria-label="Volver al portal ciudadano"
          >
            <span className="access-brand__symbol">S</span>

            <span className="access-brand__text">
              <strong>SIGC</strong>
              <small>Sistema Integrado de Gestión Ciudadana</small>
            </span>
          </button>

          <span className="access-header__label">
            Portal ciudadano e institucional
          </span>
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
              Identidad con SEGIP y biometría o ingresa mediante Ciudadanía
              Digital.
            </p>

            <div className="access-intro__features">
              <div>
                <span className="access-feature__number">01</span>
                <span>
                  <strong>Identidad SEGIP + Biometría</strong>
                  <small>Prueba de vida con CI y vinculación celular</small>
                </span>
              </div>

              <div>
                <span className="access-feature__number">02</span>
                <span>
                  <strong>Ciudadanía Digital + PIN 2FA</strong>
                  <small>Verificación en 2 pasos al celular registrado</small>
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
                      modo === "login" ? "access-submit" : "access-back"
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
                      modo === "registro" ? "access-submit" : "access-back"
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
                      modo === "ciudadania" ? "access-submit" : "access-back"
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
                        Ingresa tu usuario o correo y contraseña registrados en
                        el sistema.
                      </p>
                    </div>

                    <form className="access-form" onSubmit={manejarLogin}>
                      <label className="access-field">
                        <span>Usuario o correo electrónico</span>
                        <input
                          type="text"
                          value={identificador}
                          onChange={(event) =>
                            setIdentificador(event.target.value)
                          }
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
                            onChange={(event) =>
                              setContrasena(event.target.value)
                            }
                            placeholder="Ingresa tu contraseña"
                            autoComplete="current-password"
                            disabled={enviando}
                            required
                          />

                          <button
                            type="button"
                            onClick={() =>
                              setMostrarPassword((actual) => !actual)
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
                  </>
                )}

                {modo === "registro" && pasoRegistro === "datos" && (
                  <>
                    <div className="access-form-heading">
                      <span className="access-form-heading__eyebrow">
                        PASO 1 DE 2 · VALIDACIÓN CIVIL SEGIP
                      </span>
                      <h2>Registro ciudadano</h2>
                      <p>
                        Contrastamos tu Cédula de Identidad con SEGIP y
                        vincularemos tu número de celular para verificación en 2
                        pasos.
                      </p>
                    </div>

                    <form
                      className="access-form"
                      onSubmit={manejarRegistroSegip}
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
                            placeholder="Ej. Carlos Eduardo"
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
                            placeholder="Ej. Mendoza Rojas"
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
                            onChange={(e) =>
                              setRegFechaNacimiento(e.target.value)
                            }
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

                      <div
                        style={{
                          display: "grid",
                          gridTemplateColumns: "1.2fr 1fr",
                          gap: "10px",
                        }}
                      >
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
                          <span>Número de celular *</span>
                          <input
                            type="tel"
                            inputMode="numeric"
                            maxLength={12}
                            value={regCelular}
                            onChange={(e) =>
                              setRegCelular(
                                e.target.value.replace(/[^\d+]/g, "")
                              )
                            }
                            placeholder="Ej. 71234567"
                            disabled={enviando}
                            required
                          />
                        </label>
                      </div>

                      <label className="access-field">
                        <span>Contraseña (mínimo 8 caracteres) *</span>
                        <input
                          type="password"
                          value={regContrasena}
                          onChange={(e) => setRegContrasena(e.target.value)}
                          placeholder="Crea una contraseña segura"
                          minLength={8}
                          autoComplete="new-password"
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
                          ? "Contrastando con SEGIP..."
                          : "Verificar identidad y continuar"}
                        <span aria-hidden="true">→</span>
                      </button>
                    </form>
                  </>
                )}

                {modo === "registro" && pasoRegistro === "biometria" && (
                  <>
                    <div className="access-form-heading">
                      <span className="access-form-heading__eyebrow">
                        PASO 2 DE 2 · BIOMETRÍA DOCUMENTAL
                      </span>
                      <h2>Verificación en vivo</h2>
                      <p>
                        Captura una fotografía en vivo sosteniendo el anverso de
                        tu Cédula de Identidad para activar tu cuenta.
                      </p>
                    </div>

                    {avisoExito && (
                      <div
                        className="access-demo-notice"
                        role="status"
                        style={{ marginBottom: "12px" }}
                      >
                        <p>{avisoExito}</p>
                      </div>
                    )}

                    {error && (
                      <div
                        className="access-alert"
                        role="alert"
                        style={{ marginBottom: "12px" }}
                      >
                        {error}
                      </div>
                    )}

                    <CapturaSelfieCI
                      onConfirmarCaptura={manejarConfirmarBiometria}
                      onCancelar={cancelarVerificacionBiometrica}
                      enviando={enviando}
                    />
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
                        Ingresa con tu identidad digital. Se verificará tu
                        registro previo en SIGC y se enviará un PIN de 6 dígitos
                        a tu celular vinculado.
                      </p>
                    </div>

                    {error && (
                      <div className="access-alert" role="alert">
                        {error}
                      </div>
                    )}

                    <button
                      type="button"
                      className="access-submit"
                      onClick={() => setModalCDAbierto(true)}
                      disabled={enviando}
                    >
                      Ingresar con Ciudadanía Digital
                      <span aria-hidden="true">→</span>
                    </button>

                    <ModalCiudadaniaDigital
                      abierto={modalCDAbierto}
                      onCerrar={() => setModalCDAbierto(false)}
                      onPrevalidar={manejarPrevalidarCiudadaniaDigital}
                      onAutorizar={manejarAutorizarCiudadaniaDigital}
                    />

                    <div className="access-demo-notice">
                      <span aria-hidden="true">ⓘ</span>
                      <p>
                        <strong>Seguridad anti-suplantación:</strong> Debes
                        contar con una cuenta previamente validada en SIGC y
                        confirmar el código SMS/WhatsApp enviado a tu celular.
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
                  <h2>Selecciona tu rol de acceso</h2>
                  <p>
                    Hola{" "}
                    <strong>
                      {usuarioAutenticado?.nombre_usuario || "usuario"}
                    </strong>
                    , elige el perfil con el que deseas operar en esta sesión.
                  </p>
                </div>

                <form
                  className="access-form"
                  onSubmit={manejarConfirmarContexto}
                >
                  <label className="access-field">
                    <span>Rol / Contexto asignado *</span>
                    <select
                      value={idUsuarioRolSeleccionado}
                      onChange={(e) =>
                        setIdUsuarioRolSeleccionado(e.target.value)
                      }
                      disabled={enviando}
                      required
                    >
                      {contextos.map((ctx) => {
                        const etiqueta = [
                          ctx.rol,
                          ctx.institucion,
                          ctx.unidad,
                        ]
                          .filter(Boolean)
                          .join(" · ");

                        return (
                          <option
                            key={ctx.id_usuario_rol}
                            value={String(ctx.id_usuario_rol)}
                          >
                            {etiqueta || `Rol #${ctx.id_usuario_rol}`}
                          </option>
                        );
                      })}
                    </select>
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
                    {enviando ? "Activando contexto..." : "Ingresar al sistema"}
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
          </div>
        </section>
      </div>
    </main>
  );
}

export default LoginPage;