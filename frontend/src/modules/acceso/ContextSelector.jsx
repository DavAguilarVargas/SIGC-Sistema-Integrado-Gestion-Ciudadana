import "./ContextSelector.css";

const NOMBRES_ROLES = {
  FUNCIONARIO_INSTITUCIONAL: "Funcionario institucional",
  SUPERVISOR_INSTITUCIONAL: "Supervisor institucional",
  AUDITOR: "Auditor",
  ADMINISTRADOR_SIGC: "Administrador SIGC",
};

const ROLES_INSTITUCIONALES = Object.keys(NOMBRES_ROLES);

function ContextSelector({
  usuario,
  contextos = [],
  cargandoId,
  error,
  onSelect,
  onLogout,
}) {
  const contextosInstitucionales = contextos.filter(
    (contexto) =>
      ROLES_INSTITUCIONALES.includes(contexto.rol)
  );

  const tieneContextoCiudadano = contextos.some(
    (contexto) => contexto.rol === "CIUDADANO"
  );

  const nombreUsuario =
    usuario?.nombre_usuario ||
    usuario?.correo ||
    "Usuario";

  return (
    <main className="context-screen">
      <div className="context-container">
        <header className="access-header">
          <div className="access-brand">
            <span className="access-brand__symbol">S</span>

            <span className="access-brand__text">
              <strong>SIGC</strong>
              <small>Sistema Integrado de Gestión Ciudadana</small>
            </span>
          </div>

          <span className="access-header__label">
            Selección de contexto
          </span>
        </header>

        <section className="context-panel">
          <div className="context-panel__heading">
            <span className="context-eyebrow">
              IDENTIDAD VERIFICADA
            </span>

            <h1>Selecciona tu espacio de trabajo</h1>

            <p>
              Bienvenido, <strong>{nombreUsuario}</strong>.
              Selecciona uno de los contextos institucionales
              habilitados para tu cuenta.
            </p>
          </div>

          {error && (
            <div className="context-alert" role="alert">
              {error}
            </div>
          )}

          {contextosInstitucionales.length > 0 ? (
            <div className="context-list">
              {contextosInstitucionales.map((contexto) => {
                const id = Number(contexto.id_usuario_rol);

                const nombreAmbito =
                  contexto.alcance === "UNIDAD"
                    ? contexto.unidad
                    : contexto.alcance === "INSTITUCION"
                      ? "Ámbito institucional"
                      : "Ámbito global";

                return (
                  <article
                    className="context-card"
                    key={contexto.id_usuario_rol}
                  >
                    <div className="context-card__top">
                      <span className="context-card__initial">
                        {(contexto.sigla_institucion || "S")
                          .charAt(0)
                          .toUpperCase()}
                      </span>

                      <span className="context-card__scope">
                        {contexto.alcance}
                      </span>
                    </div>

                    <div className="context-card__body">
                      <span className="context-card__role">
                        {NOMBRES_ROLES[contexto.rol]}
                      </span>

                      <h2>
                        {contexto.institucion ||
                          "Contexto institucional"}
                      </h2>

                      {contexto.sigla_institucion && (
                        <span className="context-card__acronym">
                          {contexto.sigla_institucion}
                        </span>
                      )}

                      <p>
                        {nombreAmbito}
                      </p>

                      {contexto.alcance === "UNIDAD" &&
                        contexto.unidad && (
                          <p className="context-card__unit">
                            Unidad: {contexto.unidad}
                          </p>
                        )}
                    </div>

                    <button
                      type="button"
                      className="context-card__button"
                      disabled={Boolean(cargandoId)}
                      onClick={() => onSelect(id)}
                    >
                      {cargandoId === id
                        ? "Activando contexto..."
                        : "Ingresar a este contexto"}
                      <span aria-hidden="true">→</span>
                    </button>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="context-empty">
              <span className="context-empty__symbol">i</span>

              <h2>No hay contextos institucionales disponibles</h2>

              <p>
                {tieneContextoCiudadano
                  ? "Tu cuenta dispone de un contexto ciudadano, pero el espacio privado del ciudadano todavía se encuentra pendiente de integración."
                  : "Tu cuenta no tiene actualmente asignaciones institucionales habilitadas. Consulta con el administrador correspondiente."}
              </p>

              <button
                type="button"
                className="context-empty__button"
                onClick={onLogout}
                disabled={Boolean(cargandoId)}
              >
                Cerrar sesión y volver al portal
              </button>
            </div>
          )}

          {contextosInstitucionales.length > 0 && (
            <div className="context-footnote">
              Los accesos mostrados provienen de las asignaciones
              verificadas por el servidor. Tu selección determina
              el contexto activo de esta sesión.
            </div>
          )}

          <button
            type="button"
            className="context-logout"
            onClick={onLogout}
            disabled={Boolean(cargandoId)}
          >
            Cerrar sesión
          </button>
        </section>

        <footer className="access-footer">
          <span>PROTOTIPO ACADÉMICO · VERSIÓN DE DESARROLLO</span>
          <span>SIGC © 2026</span>
        </footer>
      </div>
    </main>
  );
}

export default ContextSelector;