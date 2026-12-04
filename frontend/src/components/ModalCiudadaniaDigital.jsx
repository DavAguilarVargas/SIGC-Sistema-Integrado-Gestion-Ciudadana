import { useState, useEffect, useCallback } from "react";

export default function ModalCiudadaniaDigital({
  abierto,
  onCerrar,
  onPrevalidar,
  onAutorizar,
  cargando = false,
  errorExterno = "",
}) {
  const [paso, setPaso] = useState("CREDENCIALES"); // CREDENCIALES | CONSENTIMIENTO | PROCESANDO
  const [numeroDocumento, setNumeroDocumento] = useState("");
  const [complemento, setComplemento] = useState("");
  const [pinCiudadania, setPinCiudadania] = useState("");
  const [mostrarPin, setMostrarPin] = useState(false);
  const [codigoOtp, setCodigoOtp] = useState("");
  const [validando, setValidando] = useState(false);
  const [datosVerificados, setDatosVerificados] = useState(null);
  const [errorLocal, setErrorLocal] = useState("");

  const bloqueado = validando || cargando || paso === "PROCESANDO";

  const limpiarEstado = useCallback(() => {
    setPaso("CREDENCIALES");
    setNumeroDocumento("");
    setComplemento("");
    setPinCiudadania("");
    setMostrarPin(false);
    setCodigoOtp("");
    setValidando(false);
    setDatosVerificados(null);
    setErrorLocal("");
  }, []);

  const reiniciarYCerrar = useCallback(() => {
    if (bloqueado) return;
    limpiarEstado();
    if (typeof onCerrar === "function") {
      onCerrar();
    }
  }, [bloqueado, limpiarEstado, onCerrar]);

  // Limpiar datos sensibles cada vez que el modal se cierra desde el componente padre
  useEffect(() => {
    if (!abierto) {
      limpiarEstado();
    }
  }, [abierto, limpiarEstado]);

  // Cerrar con tecla Escape cuando no haya una petición en curso
  useEffect(() => {
    if (!abierto) return;

    const manejarTecla = (e) => {
      if (e.key === "Escape") {
        reiniciarYCerrar();
      }
    };

    window.addEventListener("keydown", manejarTecla);
    return () => window.removeEventListener("keydown", manejarTecla);
  }, [abierto, reiniciarYCerrar]);

  if (!abierto) return null;

  const manejarSiguiente = async (e) => {
    e.preventDefault();
    if (bloqueado) return;
    setErrorLocal("");

    const docLimpio = numeroDocumento.trim();
    const compLimpio = complemento.trim().toUpperCase();
    const pinLimpio = pinCiudadania.trim();

    if (!/^[0-9]{5,12}$/.test(docLimpio)) {
      setErrorLocal(
        "La Cédula de Identidad debe contener entre 5 y 12 dígitos numéricos."
      );
      return;
    }

    if (compLimpio && !/^[A-Z0-9]{1,3}$/.test(compLimpio)) {
      setErrorLocal(
        "El complemento debe tener entre 1 y 3 caracteres alfanuméricos."
      );
      return;
    }

    if (pinLimpio.length < 4 || pinLimpio.length > 20) {
      setErrorLocal(
        "Ingresa un PIN o contraseña válido de Ciudadanía Digital."
      );
      return;
    }

    // Paso 1: Validar padrón + registro previo en SIGC + envío de PIN al celular registrado
    if (typeof onPrevalidar === "function") {
      setValidando(true);
      try {
        const datos = await onPrevalidar({
          numero_documento: docLimpio,
          complemento: compLimpio,
          pin_ciudadania: pinLimpio,
        });
        setDatosVerificados(datos);
        setPinCiudadania("");
        setCodigoOtp("");
        setPaso("CONSENTIMIENTO");
      } catch (err) {
        setErrorLocal(
          err?.message ||
            "No se pudo verificar la identidad con los datos ingresados."
        );
      } finally {
        setValidando(false);
      }
    }
  };

  const manejarAutorizacion = async (e) => {
    if (e) e.preventDefault();
    if (bloqueado) return;
    setErrorLocal("");

    const otpLimpio = codigoOtp.trim();
    if (!/^\d{6}$/.test(otpLimpio)) {
      setErrorLocal(
        "Ingresa el PIN de verificación de 6 dígitos enviado a tu celular."
      );
      return;
    }

    setPaso("PROCESANDO");

    try {
      await onAutorizar({
        id_desafio: datosVerificados?.id_desafio,
        codigo_otp: otpLimpio,
      });
      limpiarEstado();
    } catch (err) {
      const expiro =
        err?.status === 410 || /expirado|limite/i.test(err?.message || "");

      if (expiro) {
        setDatosVerificados(null);
        setCodigoOtp("");
        setPaso("CREDENCIALES");
      } else {
        setPaso("CONSENTIMIENTO");
      }

      setErrorLocal(
        err?.message ||
          "No se pudo completar la autorización con Ciudadanía Digital."
      );
    }
  };

  const mensajeError = errorLocal || errorExterno;
  const verificacion = datosVerificados?.verificacion;
  const cedulaMostrada =
    verificacion?.cedula_identidad ||
    datosVerificados?.documento ||
    `${numeroDocumento}${complemento ? `-${complemento}` : ""}`;

  return (
    <div
      style={styles.overlay}
      role="dialog"
      aria-modal="true"
      aria-labelledby="cd-modal-titulo"
    >
      <div style={styles.ventana} onClick={(e) => e.stopPropagation()}>
        {/* Barra simulada de navegador externo (IdP) */}
        <div style={styles.barraNavegador}>
          <div style={styles.puntos}>
            <span style={{ ...styles.punto, backgroundColor: "var(--color-error)" }} />
            <span style={{ ...styles.punto, backgroundColor: "var(--color-accent)" }} />
            <span style={{ ...styles.punto, backgroundColor: "var(--color-success)" }} />
          </div>
          <div style={styles.urlBar}>
            🔒 https://ciudadaniadigital.bo/oauth/authorize?client_id=sigc_bo
          </div>
          <button
            type="button"
            onClick={reiniciarYCerrar}
            disabled={bloqueado}
            style={{
              ...styles.btnCerrar,
              opacity: bloqueado ? 0.4 : 1,
              cursor: bloqueado ? "not-allowed" : "pointer",
            }}
            aria-label="Cerrar ventana"
          >
            ✕
          </button>
        </div>

        {/* Cabecera institucional simulada */}
        <div style={styles.header}>
          <div style={styles.badge}>AGETIC · Simulador OAuth 2.0</div>
          <h2 id="cd-modal-titulo" style={styles.titulo}>
            Ciudadanía Digital
          </h2>
          <p style={styles.subtitulo}>
            Estado Plurinacional de Bolivia — Identidad Digital
          </p>
        </div>

        <div style={styles.cuerpo}>
          {mensajeError && (
            <div style={styles.alertaError} role="alert">
              {mensajeError}
            </div>
          )}

          {/* PASO 1: CREDENCIALES */}
          {paso === "CREDENCIALES" && (
            <form
              onSubmit={manejarSiguiente}
              style={styles.formulario}
              autoComplete="off"
            >
              <p style={styles.textoInfo}>
                Inicia sesión en tu cuenta de{" "}
                <strong>Ciudadanía Digital</strong> para continuar hacia{" "}
                <strong>SIGC</strong>.
              </p>

              <div style={styles.filaDoble}>
                <div style={{ flex: 2 }}>
                  <label htmlFor="cd-ci" style={styles.label}>
                    Cédula de Identidad (CI)
                  </label>
                  <input
                    id="cd-ci"
                    type="text"
                    inputMode="numeric"
                    maxLength={12}
                    autoComplete="off"
                    value={numeroDocumento}
                    onChange={(e) =>
                      setNumeroDocumento(e.target.value.replace(/\D/g, ""))
                    }
                    placeholder="Ej. 8349201"
                    style={styles.input}
                    disabled={bloqueado}
                    autoFocus
                    required
                  />
                </div>
                <div style={{ flex: 1 }}>
                  <label htmlFor="cd-comp" style={styles.label}>
                    Complemento
                  </label>
                  <input
                    id="cd-comp"
                    type="text"
                    maxLength={3}
                    autoComplete="off"
                    value={complemento}
                    onChange={(e) =>
                      setComplemento(
                        e.target.value
                          .replace(/[^a-zA-Z0-9]/g, "")
                          .toUpperCase()
                      )
                    }
                    placeholder="Opcional"
                    style={styles.input}
                    disabled={bloqueado}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="cd-pin" style={styles.label}>
                  PIN / Contraseña
                </label>
                <div style={styles.inputConAccion}>
                  <input
                    id="cd-pin"
                    type={mostrarPin ? "text" : "password"}
                    maxLength={20}
                    autoComplete="one-time-code"
                    value={pinCiudadania}
                    onChange={(e) => setPinCiudadania(e.target.value)}
                    placeholder="••••••••"
                    style={{ ...styles.input, paddingRight: "68px" }}
                    disabled={bloqueado}
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setMostrarPin((prev) => !prev)}
                    disabled={bloqueado}
                    style={styles.btnMostrarPin}
                  >
                    {mostrarPin ? "Ocultar" : "Ver"}
                  </button>
                </div>
              </div>

              <div style={styles.acciones}>
                <button
                  type="button"
                  onClick={reiniciarYCerrar}
                  disabled={bloqueado}
                  style={styles.btnSecundario}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={bloqueado}
                  style={styles.btnPrimario}
                >
                  {validando ? "Verificando..." : "Continuar"}
                </button>
              </div>
            </form>
          )}

          {/* PASO 2: CONSENTIMIENTO DE DATOS + VERIFICACIÓN PIN AL CELULAR */}
          {paso === "CONSENTIMIENTO" && (
            <form onSubmit={manejarAutorizacion} style={styles.formulario}>
              <div style={styles.cajaCliente}>
                <strong>SIGC — Sistema Integrado de Gestión Ciudadana</strong>{" "}
                solicita autorización para acceder a los siguientes datos de tu
                identidad digital:
              </div>

              <ul style={styles.listaPermisos}>
                <li>
                  <strong>Cédula de Identidad:</strong> {cedulaMostrada}
                </li>
                <li>
                  <strong>Identidad verificada:</strong>{" "}
                  {verificacion?.nombres && verificacion?.apellidos ? (
                    <>
                      {verificacion.nombres} {verificacion.apellidos}
                      {verificacion.fecha_nacimiento
                        ? ` · Fecha de nacimiento: ${verificacion.fecha_nacimiento}`
                        : ""}{" "}
                      (padrón validado).
                    </>
                  ) : (
                    "Nombres, apellidos y fecha de nacimiento (padrón validado)."
                  )}
                </li>
                {verificacion?.usuario_sigc && (
                  <li>
                    <strong>Usuario SIGC asignado:</strong>{" "}
                    <code>{verificacion.usuario_sigc}</code>
                  </li>
                )}
                <li>
                  <strong>Nivel de autenticación:</strong>{" "}
                  {verificacion?.nivel_autenticacion ||
                    "Ciudadanía Digital (ALTO — validez legal para trámites)."}
                </li>
              </ul>

              <div style={styles.cajaOtp}>
                <p style={styles.textoOtp}>
                  <strong>Verificación en 2 pasos:</strong> enviamos un PIN de 6
                  dígitos por SMS/WhatsApp a tu celular registrado{" "}
                  {datosVerificados?.celular_enmascarado ? (
                    <strong>({datosVerificados.celular_enmascarado})</strong>
                  ) : (
                    "en SIGC"
                  )}
                  .
                </p>

                <label htmlFor="cd-otp" style={styles.label}>
                  PIN de verificación (6 dígitos)
                </label>
                <input
                  id="cd-otp"
                  type="text"
                  inputMode="numeric"
                  pattern="\d{6}"
                  maxLength={6}
                  autoComplete="one-time-code"
                  value={codigoOtp}
                  onChange={(e) =>
                    setCodigoOtp(e.target.value.replace(/\D/g, "").slice(0, 6))
                  }
                  placeholder="000000"
                  style={styles.inputOtp}
                  disabled={bloqueado}
                  autoFocus
                  required
                />
              </div>

              <p style={styles.notaLegal}>
                Al autorizar, se emitirá un token de acceso temporal hacia el
                SIGC. Tu PIN no será compartido con la entidad.
              </p>

              <div style={styles.acciones}>
                <button
                  type="button"
                  onClick={() => {
                    setDatosVerificados(null);
                    setCodigoOtp("");
                    setErrorLocal("");
                    setPaso("CREDENCIALES");
                  }}
                  disabled={bloqueado}
                  style={styles.btnSecundario}
                >
                  Volver
                </button>
                <button
                  type="submit"
                  disabled={bloqueado || codigoOtp.length !== 6}
                  style={styles.btnPrimario}
                >
                  Autorizar y continuar
                </button>
              </div>
            </form>
          )}

          {/* PASO 3: INTERCAMBIO DE TOKEN */}
          {paso === "PROCESANDO" && (
            <div style={styles.estadoCargando}>
              <div style={styles.spinner} />
              <p style={{ margin: "12px 0 4px", fontWeight: 600 }}>
                Validando autorización con Ciudadanía Digital...
              </p>
              <p style={{ margin: 0, fontSize: "0.85rem", color: "var(--color-text-secondary)" }}>
                Redirigiendo de vuelta al SIGC
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

const styles = {
  overlay: {
    position: "fixed",
    inset: 0,
    backgroundColor: "var(--color-overlay)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 1000,
    padding: "16px",
  },
  ventana: {
    width: "100%",
    maxWidth: "460px",
    backgroundColor: "var(--color-surface)",
    borderRadius: "12px",
    overflow: "hidden",
    boxShadow: "none",
    fontFamily: "system-ui, -apple-system, sans-serif",
  },
  barraNavegador: {
    display: "flex",
    alignItems: "center",
    gap: "10px",
    padding: "10px 14px",
    backgroundColor: "var(--color-canvas)",
    borderBottom: "1px solid var(--color-border)",
  },
  puntos: { display: "flex", gap: "6px" },
  punto: { width: "10px", height: "10px", borderRadius: "50%" },
  urlBar: {
    flex: 1,
    fontSize: "0.75rem",
    color: "var(--color-text-secondary)",
    backgroundColor: "var(--color-surface)",
    padding: "5px 10px",
    borderRadius: "6px",
    border: "1px solid var(--color-border-input)",
    whiteSpace: "nowrap",
    overflow: "hidden",
    textOverflow: "ellipsis",
  },
  btnCerrar: {
    border: "none",
    background: "transparent",
    fontSize: "1rem",
    color: "var(--color-text-secondary)",
  },
  header: {
    backgroundColor: "var(--color-brand-primary)",
    color: "var(--color-text-on-dark)",
    padding: "20px 24px",
  },
  badge: {
    display: "inline-block",
    fontSize: "0.7rem",
    textTransform: "uppercase",
    letterSpacing: "0.05em",
    backgroundColor: "var(--color-brand-hover)",
    padding: "3px 8px",
    borderRadius: "999px",
    marginBottom: "8px",
  },
  titulo: { margin: 0, fontSize: "1.3rem" },
  subtitulo: { margin: "4px 0 0", fontSize: "0.85rem", opacity: 0.9 },
  cuerpo: { padding: "22px 24px" },
  formulario: { display: "flex", flexDirection: "column", gap: "14px" },
  textoInfo: { margin: 0, fontSize: "0.9rem", color: "var(--color-text-secondary)" },
  filaDoble: { display: "flex", gap: "10px" },
  label: {
    display: "block",
    fontSize: "0.82rem",
    fontWeight: 600,
    color: "var(--color-text)",
    marginBottom: "4px",
  },
  input: {
    width: "100%",
    padding: "9px 11px",
    borderRadius: "8px",
    border: "1px solid var(--color-border-input)",
    fontSize: "0.92rem",
    boxSizing: "border-box",
  },
  inputConAccion: {
    position: "relative",
    display: "flex",
    alignItems: "center",
  },
  btnMostrarPin: {
    position: "absolute",
    right: "8px",
    border: "none",
    background: "transparent",
    color: "var(--color-brand-primary)",
    fontSize: "0.78rem",
    fontWeight: 600,
    cursor: "pointer",
    padding: "4px 6px",
  },
  cajaCliente: {
    backgroundColor: "var(--color-canvas)",
    border: "1px solid var(--color-border)",
    borderRadius: "8px",
    padding: "12px",
    fontSize: "0.9rem",
    color: "var(--color-text)",
  },
  listaPermisos: {
    margin: 0,
    paddingLeft: "18px",
    fontSize: "0.86rem",
    color: "var(--color-text-secondary)",
    display: "flex",
    flexDirection: "column",
    gap: "8px",
  },
  cajaOtp: {
    backgroundColor: "var(--color-info-bg)",
    border: "1px solid var(--color-info)",
    borderRadius: "8px",
    padding: "12px",
    display: "flex",
    flexDirection: "column",
    gap: "8px",
  },
  textoOtp: {
    margin: 0,
    fontSize: "0.83rem",
    color: "var(--color-info)",
  },
  inputOtp: {
    width: "100%",
    padding: "10px 12px",
    borderRadius: "8px",
    border: "1px solid var(--color-info)",
    fontSize: "1.1rem",
    fontWeight: 700,
    letterSpacing: "0.25em",
    textAlign: "center",
    boxSizing: "border-box",
    backgroundColor: "var(--color-surface)",
  },
  notaLegal: {
    margin: 0,
    fontSize: "0.78rem",
    color: "var(--color-text-secondary)",
  },
  acciones: {
    display: "flex",
    justifyContent: "flex-end",
    gap: "10px",
    marginTop: "6px",
  },
  btnPrimario: {
    backgroundColor: "var(--color-brand-primary)",
    color: "var(--color-text-on-dark)",
    border: "none",
    padding: "10px 16px",
    borderRadius: "8px",
    fontWeight: 600,
    cursor: "pointer",
  },
  btnSecundario: {
    backgroundColor: "var(--color-surface)",
    color: "var(--color-text-secondary)",
    border: "1px solid var(--color-border-input)",
    padding: "10px 16px",
    borderRadius: "8px",
    fontWeight: 600,
    cursor: "pointer",
  },
  alertaError: {
    backgroundColor: "var(--color-error-bg)",
    color: "var(--color-error)",
    border: "1px solid var(--color-error)",
    borderRadius: "8px",
    padding: "10px 12px",
    fontSize: "0.85rem",
    marginBottom: "14px",
  },
  estadoCargando: {
    textAlign: "center",
    padding: "24px 0",
    color: "var(--color-text)",
  },
  spinner: {
    width: "34px",
    height: "34px",
    border: "4px solid var(--color-border)",
    borderTopColor: "var(--color-brand-primary)",
    borderRadius: "50%",
    margin: "0 auto",
  },
};