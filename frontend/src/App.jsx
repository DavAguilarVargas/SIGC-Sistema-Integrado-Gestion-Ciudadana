import { useEffect, useState } from "react";
import { api } from "./api/http";

function App() {
  const [respuestaApi, setRespuestaApi] = useState(null);
  const [respuestaDb, setRespuestaDb] = useState(null);

  const [errorApi, setErrorApi] = useState(null);
  const [errorDb, setErrorDb] = useState(null);

  useEffect(() => {
    let activo = true;

    // Comprobar el funcionamiento de Express.
    api.get("/health")
      .then(({ data }) => {
        if (activo) {
          setRespuestaApi(data);
        }
      })
      .catch((err) => {
        if (activo) {
          setErrorApi(err.response?.data?.message || err.message);
        }
      });

    // Comprobar la conexión de Express con PostgreSQL.
    api.get("/health/db")
      .then(({ data }) => {
        if (activo) {
          setRespuestaDb(data);
        }
      })
      .catch((err) => {
        if (activo) {
          setErrorDb(err.response?.data?.message || err.message);
        }
      });

    return () => {
      activo = false;
    };
  }, []);

  return (
    <main style={{
      minHeight: "100vh",
      display: "grid",
      placeItems: "center",
      background: "#f1f5f9",
      fontFamily: "Arial, sans-serif",
      padding: "24px"
    }}>
      <section style={{
        background: "white",
        padding: "32px",
        borderRadius: "12px",
        maxWidth: "520px",
        width: "100%",
        boxShadow: "0 4px 16px rgba(0,0,0,0.08)"
      }}>
        <h1>SIGC</h1>
        <p>Sistema Integrado de Gestión Ciudadana</p>

        <h2>Estado de los servicios</h2>

        <div>
          <h3>Servidor API (Express)</h3>

          {respuestaApi && (
            <>
              <p>Estado: Conectado</p>
              <p>{respuestaApi.message}</p>
            </>
          )}

          {errorApi && (
            <p>Error de API: {errorApi}</p>
          )}

          {!respuestaApi && !errorApi && (
            <p>Comprobando servidor...</p>
          )}
        </div>

        <hr />

        <div>
          <h3>Base de datos (PostgreSQL)</h3>

          {respuestaDb && (
            <>
              <p>Estado: Conectado</p>
              <p>{respuestaDb.message}</p>
              <p>Base de datos: {respuestaDb.database}</p>
              <small>
                Última comprobación:{" "}
                {new Date(respuestaDb.serverTime).toLocaleString()}
              </small>
            </>
          )}

          {errorDb && (
            <p>Error de base de datos: {errorDb}</p>
          )}

          {!respuestaDb && !errorDb && (
            <p>Comprobando conexión...</p>
          )}
        </div>
      </section>
    </main>
  );
}

export default App;
