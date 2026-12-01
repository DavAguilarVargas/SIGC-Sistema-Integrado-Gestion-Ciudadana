import { useEffect, useState } from "react";
import {
  asignarRolUsuarioAdmin,
  cambiarEstadoInstitucionAdmin,
  cambiarEstadoTramiteAdmin,
  cambiarEstadoUnidadAdmin,
  cambiarEstadoUsuarioAdmin,
  crearInstitucionAdmin,
  crearTramiteAdmin,
  crearUnidadAdmin,
  crearUsuarioAdmin,
  listarInstitucionesAdmin,
  listarRolesAdmin,
  listarTramitesAdmin,
  listarUnidadesAdmin,
  listarUsuariosAdmin,
  revocarRolUsuarioAdmin,
} from "./administracion.api";
import "../atencion/AtencionPage.css";

function extraerMensajeError(err, fallback) {
  return err?.response?.data?.message || err?.message || fallback;
}

export default function AdministracionPage() {
  const [pestana, setPestana] = useState("instituciones");
  const [recarga, setRecarga] = useState(0);

  const [instituciones, setInstituciones] = useState([]);
  const [unidades, setUnidades] = useState([]);
  const [tramites, setTramites] = useState([]);
  const [roles, setRoles] = useState([]);
  const [usuarios, setUsuarios] = useState([]);

  const [cargando, setCargando] = useState(true);
  const [procesando, setProcesando] = useState(false);
  const [error, setError] = useState("");
  const [mensajeExito, setMensajeExito] = useState("");

  // Formularios
  const [formInst, setFormInst] = useState({
    nombre: "",
    sigla: "",
    descripcion: "",
  });

  const [formUnidad, setFormUnidad] = useState({
    id_institucion: "",
    id_unidad_padre: "",
    nombre: "",
    nivel: "",
    descripcion: "",
  });

  const [formTramite, setFormTramite] = useState({
    id_institucion: "",
    nombre: "",
    descripcion: "",
    requiere_pago: false,
    costo: "",
    plazo_dias: "5",
    canales_atencion: "Portal Web y Ventanilla",
  });

  const [formUsuario, setFormUsuario] = useState({
    nombre_usuario: "",
    correo: "",
    clave: "",
    es_funcionario: true,
    codigo_funcionario: "",
    cargo: "",
    id_unidad_funcionario: "",
    id_rol: "",
    alcance: "INSTITUCION",
    id_institucion: "",
    id_unidad_rol: "",
  });

  // Modal de asignar rol adicional
  const [usuarioRolModal, setUsuarioRolModal] = useState(null);
  const [formAsignarRol, setFormAsignarRol] = useState({
    id_rol: "",
    alcance: "INSTITUCION",
    id_institucion: "",
    id_unidad: "",
  });

  useEffect(() => {
    const controller = new AbortController();
    setCargando(true);
    setError("");

    Promise.all([
      listarInstitucionesAdmin(controller.signal),
      listarUnidadesAdmin({}, controller.signal),
      listarTramitesAdmin({}, controller.signal),
      listarRolesAdmin(controller.signal),
      listarUsuariosAdmin(controller.signal),
    ])
      .then(([insts, unis, trams, rls, usrs]) => {
        setInstituciones(insts);
        setUnidades(unis);
        setTramites(trams);
        setRoles(rls);
        setUsuarios(usrs);

        const defaultInst = insts[0]?.id_institucion
          ? String(insts[0].id_institucion)
          : "";
        setFormUnidad((prev) => ({
          ...prev,
          id_institucion: prev.id_institucion || defaultInst,
        }));
        setFormTramite((prev) => ({
          ...prev,
          id_institucion: prev.id_institucion || defaultInst,
        }));
        setFormUsuario((prev) => ({
          ...prev,
          id_institucion: prev.id_institucion || defaultInst,
          id_rol: prev.id_rol || (rls[0]?.id_rol ? String(rls[0].id_rol) : ""),
        }));
      })
      .catch((err) => {
        if (err?.name === "CanceledError" || err?.code === "ERR_CANCELED") {
          return;
        }
        setError(
          extraerMensajeError(
            err,
            "No fue posible cargar la información administrativa."
          )
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setCargando(false);
        }
      });

    return () => controller.abort();
  }, [recarga]);

  async function handleCrearInstitucion(e) {
    e.preventDefault();
    setError("");
    setMensajeExito("");
    setProcesando(true);
    try {
      const creada = await crearInstitucionAdmin(formInst);
      setFormInst({ nombre: "", sigla: "", descripcion: "" });
      setMensajeExito(`Institución "${creada.nombre}" registrada.`);
      setRecarga((p) => p + 1);
    } catch (err) {
      setError(extraerMensajeError(err, "No se pudo crear la institución."));
    } finally {
      setProcesando(false);
    }
  }

  async function handleToggleInstitucion(inst) {
    setError("");
    setMensajeExito("");
    setProcesando(true);
    const nuevoEstado = inst.estado === "ACTIVA" ? "INACTIVA" : "ACTIVA";
    try {
      await cambiarEstadoInstitucionAdmin(inst.id_institucion, nuevoEstado);
      setMensajeExito(
        `Institución ${inst.sigla} actualizada a ${nuevoEstado}.`
      );
      setRecarga((p) => p + 1);
    } catch (err) {
      setError(extraerMensajeError(err, "No se pudo actualizar el estado."));
    } finally {
      setProcesando(false);
    }
  }

  async function handleCrearUnidad(e) {
    e.preventDefault();
    setError("");
    setMensajeExito("");
    setProcesando(true);
    try {
      const creada = await crearUnidadAdmin(formUnidad);
      setFormUnidad((prev) => ({
        ...prev,
        id_unidad_padre: "",
        nombre: "",
        nivel: "",
        descripcion: "",
      }));
      setMensajeExito(`Unidad "${creada.nombre}" registrada.`);
      setRecarga((p) => p + 1);
    } catch (err) {
      setError(extraerMensajeError(err, "No se pudo crear la unidad."));
    } finally {
      setProcesando(false);
    }
  }

  async function handleToggleUnidad(uni) {
    setError("");
    setMensajeExito("");
    setProcesando(true);
    const nuevoEstado = uni.estado === "ACTIVA" ? "INACTIVA" : "ACTIVA";
    try {
      await cambiarEstadoUnidadAdmin(uni.id_unidad, nuevoEstado);
      setMensajeExito(`Unidad "${uni.nombre}" marcada como ${nuevoEstado}.`);
      setRecarga((p) => p + 1);
    } catch (err) {
      setError(extraerMensajeError(err, "No se pudo actualizar la unidad."));
    } finally {
      setProcesando(false);
    }
  }

  async function handleCrearTramite(e) {
    e.preventDefault();
    setError("");
    setMensajeExito("");
    setProcesando(true);
    try {
      const creado = await crearTramiteAdmin({
        ...formTramite,
        costo: formTramite.requiere_pago ? Number(formTramite.costo) : 0,
      });
      setFormTramite((prev) => ({
        ...prev,
        nombre: "",
        descripcion: "",
        requiere_pago: false,
        costo: "",
      }));
      setMensajeExito(`Trámite "${creado.nombre}" agregado al catálogo.`);
      setRecarga((p) => p + 1);
    } catch (err) {
      setError(extraerMensajeError(err, "No se pudo registrar el trámite."));
    } finally {
      setProcesando(false);
    }
  }

  async function handleToggleTramite(tram) {
    setError("");
    setMensajeExito("");
    setProcesando(true);
    const nuevoEstado = tram.estado === "ACTIVO" ? "INACTIVO" : "ACTIVO";
    try {
      await cambiarEstadoTramiteAdmin(tram.id_tramite, nuevoEstado);
      setMensajeExito(`Trámite "${tram.nombre}" marcado como ${nuevoEstado}.`);
      setRecarga((p) => p + 1);
    } catch (err) {
      setError(extraerMensajeError(err, "No se pudo actualizar el trámite."));
    } finally {
      setProcesando(false);
    }
  }

  async function handleCrearUsuario(e) {
    e.preventDefault();
    setError("");
    setMensajeExito("");
    setProcesando(true);
    try {
      await crearUsuarioAdmin(formUsuario);
      setFormUsuario((prev) => ({
        ...prev,
        nombre_usuario: "",
        correo: "",
        clave: "",
        codigo_funcionario: "",
        cargo: "",
      }));
      setMensajeExito(
        `Usuario "${formUsuario.nombre_usuario}" creado correctamente.`
      );
      setRecarga((p) => p + 1);
    } catch (err) {
      setError(extraerMensajeError(err, "No se pudo crear el usuario."));
    } finally {
      setProcesando(false);
    }
  }

  async function handleToggleUsuario(usr) {
    setError("");
    setMensajeExito("");
    setProcesando(true);
    const nuevoEstado = usr.estado === "ACTIVO" ? "INACTIVO" : "ACTIVO";
    try {
      await cambiarEstadoUsuarioAdmin(usr.id_usuario, nuevoEstado);
      setMensajeExito(
        `Usuario ${usr.nombre_usuario} actualizado a ${nuevoEstado}.`
      );
      setRecarga((p) => p + 1);
    } catch (err) {
      setError(extraerMensajeError(err, "No se pudo actualizar el usuario."));
    } finally {
      setProcesando(false);
    }
  }

  function abrirModalRol(usr) {
    setUsuarioRolModal(usr);
    setFormAsignarRol({
      id_rol: roles[0]?.id_rol ? String(roles[0].id_rol) : "",
      alcance: "INSTITUCION",
      id_institucion: instituciones[0]?.id_institucion
        ? String(instituciones[0].id_institucion)
        : "",
      id_unidad: "",
    });
    setError("");
  }

  async function handleAsignarRolModal(e) {
    e.preventDefault();
    if (!usuarioRolModal) return;
    setError("");
    setMensajeExito("");
    setProcesando(true);
    try {
      await asignarRolUsuarioAdmin(usuarioRolModal.id_usuario, formAsignarRol);
      setMensajeExito(
        `Rol asignado a ${usuarioRolModal.nombre_usuario} correctamente.`
      );
      setUsuarioRolModal(null);
      setRecarga((p) => p + 1);
    } catch (err) {
      setError(extraerMensajeError(err, "No se pudo asignar el rol."));
    } finally {
      setProcesando(false);
    }
  }

  async function handleRevocarRol(idUsuarioRol) {
    setError("");
    setMensajeExito("");
    setProcesando(true);
    try {
      await revocarRolUsuarioAdmin(idUsuarioRol);
      setMensajeExito("Rol revocado correctamente.");
      setRecarga((p) => p + 1);
    } catch (err) {
      setError(extraerMensajeError(err, "No se pudo revocar el rol."));
    } finally {
      setProcesando(false);
    }
  }

  const unidadesDeInstitucionUsuario = unidades.filter(
    (u) => String(u.id_institucion) === String(formUsuario.id_institucion)
  );

  const unidadesDeInstitucionModal = unidades.filter(
    (u) => String(u.id_institucion) === String(formAsignarRol.id_institucion)
  );

  return (
    <div className="atencion-module">
      <header className="atencion-header">
        <div>
          <span className="atencion-eyebrow">CONFIGURACIÓN Y GOBERNANZA</span>
          <h1>Administración del sistema (CU-15)</h1>
          <p>
            Gestiona instituciones, unidades organizativas, catálogo de trámites,
            usuarios y asignación de roles por alcance.
          </p>
        </div>

        <button
          type="button"
          className="atencion-button atencion-button--light"
          onClick={() => {
            setError("");
            setMensajeExito("");
            setRecarga((p) => p + 1);
          }}
        >
          ↻ Actualizar
        </button>
      </header>

      {mensajeExito && (
        <div className="atencion-banner-success" role="status">
          <span>{mensajeExito}</span>
          <button
            type="button"
            onClick={() => setMensajeExito("")}
            aria-label="Cerrar aviso"
          >
            ✕
          </button>
        </div>
      )}

      {error && (
        <div className="atencion-state atencion-state--error" role="alert">
          <strong>Atención</strong>
          <p>{error}</p>
        </div>
      )}

      <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
        {[
          { id: "instituciones", label: `Instituciones (${instituciones.length})` },
          { id: "unidades", label: `Unidades (${unidades.length})` },
          { id: "tramites", label: `Trámites (${tramites.length})` },
          { id: "usuarios", label: `Usuarios y roles (${usuarios.length})` },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            className={`atencion-button ${
              pestana === tab.id
                ? "atencion-button--primary"
                : "atencion-button--light"
            }`}
            onClick={() => setPestana(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {cargando ? (
        <div className="atencion-state" role="status">
          <span className="atencion-spinner" />
          <strong>Cargando configuración institucional</strong>
        </div>
      ) : pestana === "instituciones" ? (
        <section className="atencion-list-panel">
          <div className="atencion-list-panel__heading">
            <div>
              <h2>Instituciones públicas</h2>
              <p>Entidades habilitadas en la plataforma SIGC</p>
            </div>
          </div>

          <form
            onSubmit={handleCrearInstitucion}
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
              gap: "12px",
              marginBottom: "18px",
            }}
          >
            <input
              type="text"
              placeholder="Nombre completo de la institución *"
              value={formInst.nombre}
              onChange={(e) =>
                setFormInst((p) => ({ ...p, nombre: e.target.value }))
              }
              required
              disabled={procesando}
            />
            <input
              type="text"
              placeholder="Sigla (ej. GAMLP, SEGIP) *"
              value={formInst.sigla}
              onChange={(e) =>
                setFormInst((p) => ({ ...p, sigla: e.target.value }))
              }
              required
              disabled={procesando}
            />
            <input
              type="text"
              placeholder="Descripción breve (opcional)"
              value={formInst.descripcion}
              onChange={(e) =>
                setFormInst((p) => ({ ...p, descripcion: e.target.value }))
              }
              disabled={procesando}
            />
            <button
              type="submit"
              className="atencion-button atencion-button--primary"
              disabled={procesando}
            >
              + Crear institución
            </button>
          </form>

          <div className="atencion-auditoria__table-wrap">
            <table className="atencion-auditoria__table">
              <thead>
                <tr>
                  <th>Sigla</th>
                  <th>Nombre</th>
                  <th>Unidades activas</th>
                  <th>Trámites activos</th>
                  <th>Estado</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {instituciones.map((inst) => (
                  <tr key={inst.id_institucion}>
                    <td>
                      <strong>{inst.sigla}</strong>
                    </td>
                    <td>
                      <strong>{inst.nombre}</strong>
                      {inst.descripcion && (
                        <div className="atencion-cobros__sub">
                          {inst.descripcion}
                        </div>
                      )}
                    </td>
                    <td>{inst.unidades_activas}</td>
                    <td>{inst.tramites_activos}</td>
                    <td>
                      <span className="atencion-auditoria__badge">
                        {inst.estado}
                      </span>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="atencion-button atencion-button--light"
                        onClick={() => handleToggleInstitucion(inst)}
                        disabled={procesando}
                      >
                        {inst.estado === "ACTIVA" ? "Inactivar" : "Activar"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : pestana === "unidades" ? (
        <section className="atencion-list-panel">
          <div className="atencion-list-panel__heading">
            <div>
              <h2>Unidades organizativas</h2>
              <p>Direcciones, jefaturas y ventanillas por institución</p>
            </div>
          </div>

          <form
            onSubmit={handleCrearUnidad}
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
              gap: "12px",
              marginBottom: "18px",
            }}
          >
            <select
              value={formUnidad.id_institucion}
              onChange={(e) =>
                setFormUnidad((p) => ({
                  ...p,
                  id_institucion: e.target.value,
                  id_unidad_padre: "",
                }))
              }
              required
              disabled={procesando}
            >
              <option value="">Selecciona institución *</option>
              {instituciones.map((inst) => (
                <option key={inst.id_institucion} value={inst.id_institucion}>
                  {inst.sigla} — {inst.nombre}
                </option>
              ))}
            </select>

            <input
              type="text"
              placeholder="Nombre de la unidad *"
              value={formUnidad.nombre}
              onChange={(e) =>
                setFormUnidad((p) => ({ ...p, nombre: e.target.value }))
              }
              required
              disabled={procesando}
            />

            <input
              type="text"
              placeholder="Nivel (ej. Dirección, Jefatura)"
              value={formUnidad.nivel}
              onChange={(e) =>
                setFormUnidad((p) => ({ ...p, nivel: e.target.value }))
              }
              disabled={procesando}
            />

            <select
              value={formUnidad.id_unidad_padre}
              onChange={(e) =>
                setFormUnidad((p) => ({
                  ...p,
                  id_unidad_padre: e.target.value,
                }))
              }
              disabled={procesando}
            >
              <option value="">Sin unidad superior</option>
              {unidades
                .filter(
                  (u) =>
                    String(u.id_institucion) ===
                    String(formUnidad.id_institucion)
                )
                .map((u) => (
                  <option key={u.id_unidad} value={u.id_unidad}>
                    Depende de: {u.nombre}
                  </option>
                ))}
            </select>

            <button
              type="submit"
              className="atencion-button atencion-button--primary"
              disabled={procesando}
            >
              + Crear unidad
            </button>
          </form>

          <div className="atencion-auditoria__table-wrap">
            <table className="atencion-auditoria__table">
              <thead>
                <tr>
                  <th>Institución</th>
                  <th>Unidad</th>
                  <th>Nivel</th>
                  <th>Unidad superior</th>
                  <th>Estado</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {unidades.map((uni) => (
                  <tr key={uni.id_unidad}>
                    <td>
                      <strong>{uni.sigla_institucion}</strong>
                    </td>
                    <td>
                      <strong>{uni.nombre}</strong>
                    </td>
                    <td>{uni.nivel || "—"}</td>
                    <td>{uni.unidad_padre || "—"}</td>
                    <td>
                      <span className="atencion-auditoria__badge">
                        {uni.estado}
                      </span>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="atencion-button atencion-button--light"
                        onClick={() => handleToggleUnidad(uni)}
                        disabled={procesando}
                      >
                        {uni.estado === "ACTIVA" ? "Inactivar" : "Activar"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : pestana === "tramites" ? (
        <section className="atencion-list-panel">
          <div className="atencion-list-panel__heading">
            <div>
              <h2>Catálogo de trámites</h2>
              <p>Definición de aranceles, plazos y disponibilidad ciudadana</p>
            </div>
          </div>

          <form
            onSubmit={handleCrearTramite}
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
              gap: "12px",
              marginBottom: "18px",
            }}
          >
            <select
              value={formTramite.id_institucion}
              onChange={(e) =>
                setFormTramite((p) => ({
                  ...p,
                  id_institucion: e.target.value,
                }))
              }
              required
              disabled={procesando}
            >
              <option value="">Selecciona institución *</option>
              {instituciones.map((inst) => (
                <option key={inst.id_institucion} value={inst.id_institucion}>
                  {inst.sigla} — {inst.nombre}
                </option>
              ))}
            </select>

            <input
              type="text"
              placeholder="Nombre del trámite *"
              value={formTramite.nombre}
              onChange={(e) =>
                setFormTramite((p) => ({ ...p, nombre: e.target.value }))
              }
              required
              disabled={procesando}
            />

            <input
              type="number"
              min="1"
              placeholder="Plazo (días hábiles)"
              value={formTramite.plazo_dias}
              onChange={(e) =>
                setFormTramite((p) => ({ ...p, plazo_dias: e.target.value }))
              }
              disabled={procesando}
            />

            <label
              style={{
                display: "flex",
                alignItems: "center",
                gap: "8px",
                fontSize: "0.9rem",
              }}
            >
              <input
                type="checkbox"
                checked={formTramite.requiere_pago}
                onChange={(e) =>
                  setFormTramite((p) => ({
                    ...p,
                    requiere_pago: e.target.checked,
                    costo: e.target.checked ? p.costo : "",
                  }))
                }
                disabled={procesando}
              />
              Requiere pago
            </label>

            {formTramite.requiere_pago && (
              <input
                type="number"
                step="0.01"
                min="0.01"
                placeholder="Costo (Bs.) *"
                value={formTramite.costo}
                onChange={(e) =>
                  setFormTramite((p) => ({ ...p, costo: e.target.value }))
                }
                required
                disabled={procesando}
              />
            )}

            <input
              type="text"
              placeholder="Descripción del trámite"
              value={formTramite.descripcion}
              onChange={(e) =>
                setFormTramite((p) => ({ ...p, descripcion: e.target.value }))
              }
              disabled={procesando}
            />

            <button
              type="submit"
              className="atencion-button atencion-button--primary"
              disabled={procesando}
            >
              + Crear trámite
            </button>
          </form>

          <div className="atencion-auditoria__table-wrap">
            <table className="atencion-auditoria__table">
              <thead>
                <tr>
                  <th>Institución</th>
                  <th>Trámite</th>
                  <th>Arancel</th>
                  <th>Plazo</th>
                  <th>Estado</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {tramites.map((tram) => (
                  <tr key={tram.id_tramite}>
                    <td>
                      <strong>{tram.sigla_institucion}</strong>
                    </td>
                    <td>
                      <strong>{tram.nombre}</strong>
                      {tram.descripcion && (
                        <div className="atencion-cobros__sub">
                          {tram.descripcion}
                        </div>
                      )}
                    </td>
                    <td>
                      {tram.requiere_pago
                        ? `Bs. ${Number(tram.costo).toFixed(2)}`
                        : "Gratuito"}
                    </td>
                    <td>
                      {tram.plazo_dias ? `${tram.plazo_dias} días` : "—"}
                    </td>
                    <td>
                      <span className="atencion-auditoria__badge">
                        {tram.estado}
                      </span>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="atencion-button atencion-button--light"
                        onClick={() => handleToggleTramite(tram)}
                        disabled={procesando}
                      >
                        {tram.estado === "ACTIVO" ? "Desactivar" : "Activar"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : (
        <section className="atencion-list-panel">
          <div className="atencion-list-panel__heading">
            <div>
              <h2>Usuarios, funcionarios y roles RBAC</h2>
              <p>
                Alta de cuentas institucionales y control de permisos por
                alcance
              </p>
            </div>
          </div>

          <form
            onSubmit={handleCrearUsuario}
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
              gap: "12px",
              marginBottom: "18px",
            }}
          >
            <input
              type="text"
              placeholder="Nombre de usuario *"
              value={formUsuario.nombre_usuario}
              onChange={(e) =>
                setFormUsuario((p) => ({
                  ...p,
                  nombre_usuario: e.target.value,
                }))
              }
              required
              disabled={procesando}
            />
            <input
              type="email"
              placeholder="Correo institucional *"
              value={formUsuario.correo}
              onChange={(e) =>
                setFormUsuario((p) => ({ ...p, correo: e.target.value }))
              }
              required
              disabled={procesando}
            />
            <input
              type="password"
              placeholder="Contraseña inicial (min 8) *"
              value={formUsuario.clave}
              onChange={(e) =>
                setFormUsuario((p) => ({ ...p, clave: e.target.value }))
              }
              required
              disabled={procesando}
            />

            <select
              value={formUsuario.id_rol}
              onChange={(e) =>
                setFormUsuario((p) => ({ ...p, id_rol: e.target.value }))
              }
              disabled={procesando}
            >
              <option value="">Sin rol inicial</option>
              {roles.map((r) => (
                <option key={r.id_rol} value={r.id_rol}>
                  Rol: {r.nombre}
                </option>
              ))}
            </select>

            <select
              value={formUsuario.alcance}
              onChange={(e) =>
                setFormUsuario((p) => ({
                  ...p,
                  alcance: e.target.value,
                  id_unidad_rol: "",
                }))
              }
              disabled={procesando}
            >
              <option value="INSTITUCION">Alcance: INSTITUCION</option>
              <option value="UNIDAD">Alcance: UNIDAD</option>
              <option value="GLOBAL">Alcance: GLOBAL</option>
            </select>

            {formUsuario.alcance !== "GLOBAL" && (
              <select
                value={formUsuario.id_institucion}
                onChange={(e) =>
                  setFormUsuario((p) => ({
                    ...p,
                    id_institucion: e.target.value,
                    id_unidad_funcionario: "",
                    id_unidad_rol: "",
                  }))
                }
                disabled={procesando}
              >
                <option value="">Institución *</option>
                {instituciones.map((inst) => (
                  <option
                    key={inst.id_institucion}
                    value={inst.id_institucion}
                  >
                    {inst.sigla}
                  </option>
                ))}
              </select>
            )}

            {formUsuario.alcance === "UNIDAD" && (
              <select
                value={formUsuario.id_unidad_rol}
                onChange={(e) =>
                  setFormUsuario((p) => ({
                    ...p,
                    id_unidad_rol: e.target.value,
                  }))
                }
                disabled={procesando}
              >
                <option value="">Unidad del rol *</option>
                {unidadesDeInstitucionUsuario.map((u) => (
                  <option key={u.id_unidad} value={u.id_unidad}>
                    {u.nombre}
                  </option>
                ))}
              </select>
            )}

            <label
              style={{
                display: "flex",
                alignItems: "center",
                gap: "8px",
                fontSize: "0.9rem",
              }}
            >
              <input
                type="checkbox"
                checked={formUsuario.es_funcionario}
                onChange={(e) =>
                  setFormUsuario((p) => ({
                    ...p,
                    es_funcionario: e.target.checked,
                  }))
                }
                disabled={procesando}
              />
              Perfil funcionario
            </label>

            {formUsuario.es_funcionario && (
              <>
                <input
                  type="text"
                  placeholder="Código funcionario *"
                  value={formUsuario.codigo_funcionario}
                  onChange={(e) =>
                    setFormUsuario((p) => ({
                      ...p,
                      codigo_funcionario: e.target.value,
                    }))
                  }
                  required
                  disabled={procesando}
                />
                <input
                  type="text"
                  placeholder="Cargo *"
                  value={formUsuario.cargo}
                  onChange={(e) =>
                    setFormUsuario((p) => ({ ...p, cargo: e.target.value }))
                  }
                  required
                  disabled={procesando}
                />
                <select
                  value={formUsuario.id_unidad_funcionario}
                  onChange={(e) =>
                    setFormUsuario((p) => ({
                      ...p,
                      id_unidad_funcionario: e.target.value,
                    }))
                  }
                  disabled={procesando}
                >
                  <option value="">Unidad operativa (opcional)</option>
                  {unidadesDeInstitucionUsuario.map((u) => (
                    <option key={u.id_unidad} value={u.id_unidad}>
                      {u.nombre}
                    </option>
                  ))}
                </select>
              </>
            )}

            <button
              type="submit"
              className="atencion-button atencion-button--primary"
              disabled={procesando}
            >
              + Registrar usuario
            </button>
          </form>

          <div className="atencion-auditoria__table-wrap">
            <table className="atencion-auditoria__table">
              <thead>
                <tr>
                  <th>Usuario</th>
                  <th>Funcionario / Unidad</th>
                  <th>Roles activos y alcance</th>
                  <th>Estado</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {usuarios.map((usr) => (
                  <tr key={usr.id_usuario}>
                    <td>
                      <strong>{usr.nombre_usuario}</strong>
                      <div className="atencion-cobros__sub">{usr.correo}</div>
                    </td>
                    <td>
                      {usr.codigo_funcionario ? (
                        <>
                          <strong>{usr.codigo_funcionario}</strong> · {usr.cargo}
                          <div className="atencion-cobros__sub">
                            {usr.unidad_actual
                              ? `${usr.sigla_institucion_unidad} — ${usr.unidad_actual}`
                              : "Sin unidad asignada"}
                          </div>
                        </>
                      ) : (
                        <span className="atencion-unassigned">No funcionario</span>
                      )}
                    </td>
                    <td>
                      {Array.isArray(usr.roles_activos) &&
                      usr.roles_activos.length > 0 ? (
                        <div
                          style={{
                            display: "flex",
                            flexDirection: "column",
                            gap: "4px",
                          }}
                        >
                          {usr.roles_activos.map((r) => (
                            <div
                              key={r.id_usuario_rol}
                              style={{
                                display: "flex",
                                alignItems: "center",
                                gap: "6px",
                              }}
                            >
                              <span className="atencion-auditoria__badge">
                                {r.rol} ({r.alcance}
                                {r.institucion ? ` · ${r.institucion}` : ""}
                                {r.unidad ? ` · ${r.unidad}` : ""})
                              </span>
                              <button
                                type="button"
                                className="atencion-button atencion-button--light"
                                style={{ padding: "2px 6px", fontSize: "0.75rem" }}
                                onClick={() =>
                                  handleRevocarRol(r.id_usuario_rol)
                                }
                                disabled={procesando}
                                title="Revocar rol"
                              >
                                ✕
                              </button>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <span className="atencion-unassigned">Sin roles activos</span>
                      )}
                    </td>
                    <td>
                      <span className="atencion-auditoria__badge">
                        {usr.estado}
                      </span>
                    </td>
                    <td>
                      <div className="atencion-row-actions">
                        <button
                          type="button"
                          className="atencion-button atencion-button--light"
                          onClick={() => abrirModalRol(usr)}
                          disabled={procesando}
                        >
                          + Rol
                        </button>
                        <button
                          type="button"
                          className="atencion-button atencion-button--light"
                          onClick={() => handleToggleUsuario(usr)}
                          disabled={procesando}
                        >
                          {usr.estado === "ACTIVO" ? "Inactivar" : "Activar"}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {usuarioRolModal && (
        <div
          className="atencion-modal-backdrop"
          role="dialog"
          aria-modal="true"
        >
          <div className="atencion-modal">
            <div className="atencion-modal__header">
              <div>
                <span className="atencion-eyebrow">ASIGNACIÓN DE ROL</span>
                <h3>{usuarioRolModal.nombre_usuario}</h3>
              </div>
              <button
                type="button"
                className="atencion-modal__close"
                onClick={() => setUsuarioRolModal(null)}
                disabled={procesando}
              >
                ✕
              </button>
            </div>

            <form
              className="atencion-modal__form"
              onSubmit={handleAsignarRolModal}
            >
              <label className="atencion-modal__field">
                <span>Rol *</span>
                <select
                  value={formAsignarRol.id_rol}
                  onChange={(e) =>
                    setFormAsignarRol((p) => ({ ...p, id_rol: e.target.value }))
                  }
                  required
                >
                  {roles.map((r) => (
                    <option key={r.id_rol} value={r.id_rol}>
                      {r.nombre}
                    </option>
                  ))}
                </select>
              </label>

              <label className="atencion-modal__field">
                <span>Alcance *</span>
                <select
                  value={formAsignarRol.alcance}
                  onChange={(e) =>
                    setFormAsignarRol((p) => ({
                      ...p,
                      alcance: e.target.value,
                      id_unidad: "",
                    }))
                  }
                >
                  <option value="INSTITUCION">INSTITUCION</option>
                  <option value="UNIDAD">UNIDAD</option>
                  <option value="GLOBAL">GLOBAL</option>
                </select>
              </label>

              {formAsignarRol.alcance !== "GLOBAL" && (
                <label className="atencion-modal__field">
                  <span>Institución *</span>
                  <select
                    value={formAsignarRol.id_institucion}
                    onChange={(e) =>
                      setFormAsignarRol((p) => ({
                        ...p,
                        id_institucion: e.target.value,
                        id_unidad: "",
                      }))
                    }
                    required
                  >
                    <option value="">Selecciona institución</option>
                    {instituciones.map((inst) => (
                      <option
                        key={inst.id_institucion}
                        value={inst.id_institucion}
                      >
                        {inst.sigla} — {inst.nombre}
                      </option>
                    ))}
                  </select>
                </label>
              )}

              {formAsignarRol.alcance === "UNIDAD" && (
                <label className="atencion-modal__field">
                  <span>Unidad organizativa *</span>
                  <select
                    value={formAsignarRol.id_unidad}
                    onChange={(e) =>
                      setFormAsignarRol((p) => ({
                        ...p,
                        id_unidad: e.target.value,
                      }))
                    }
                    required
                  >
                    <option value="">Selecciona unidad</option>
                    {unidadesDeInstitucionModal.map((u) => (
                      <option key={u.id_unidad} value={u.id_unidad}>
                        {u.nombre}
                      </option>
                    ))}
                  </select>
                </label>
              )}

              <div className="atencion-modal__footer">
                <button
                  type="button"
                  className="atencion-button atencion-button--light"
                  onClick={() => setUsuarioRolModal(null)}
                  disabled={procesando}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="atencion-button atencion-button--primary"
                  disabled={procesando}
                >
                  {procesando ? "Guardando..." : "Asignar rol"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}