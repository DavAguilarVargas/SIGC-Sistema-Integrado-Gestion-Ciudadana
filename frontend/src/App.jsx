import { useState } from "react";

import CatalogoPage from "./modules/catalogo/CatalogoPage";
import LoginPage from "./modules/acceso/LoginPage";
import InstitutionalLayout from "./layouts/InstitutionalLayout";

function App() {
  const [vista, setVista] = useState("catalogo");
  const [usuario, setUsuario] = useState(null);

  function abrirAccesoInstitucional() {
    setVista("login");
  }

  function ingresar(datosUsuario) {
    setUsuario(datosUsuario);
    setVista("institucional");
  }

  function cerrarSesion() {
    setUsuario(null);
    setVista("catalogo");
  }

  if (vista === "login") {
    return (
      <LoginPage
        onBack={() => setVista("catalogo")}
        onLogin={ingresar}
      />
    );
  }

  if (vista === "institucional" && usuario) {
    return (
      <InstitutionalLayout
        usuario={usuario}
        onLogout={cerrarSesion}
      />
    );
  }

  return (
    <CatalogoPage
      onInstitutionalAccess={abrirAccesoInstitucional}
    />
  );
}

export default App;
