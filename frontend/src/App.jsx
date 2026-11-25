import { useEffect, useState } from "react";
import { api } from "./api/http";

function App() {
  const [respuesta, setRespuesta] = useState(null);
  const [error, setError] = useState(null);
  const [cargando, setCargando] = useState(true);

  useEffect(() => {
    let activo = true;

    api.get("/health")
      .then(({ data }) => {
  console.log("Respuesta recibida desde la API:", data);
        if (activo) {
          setRespuesta(data);
        }
      })
      .catch((err) => {
        if (activo) {
          setError(
            err.response?.data?.message || err.message
          );
        }
      })
      .finally(() => {
        if (activo) {
          setCargando(false);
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

        <h2>Conexión con el servidor</h2>

        {cargando && <p>Comprobando conexión...</p>}

        {respuesta && (
          <div>
            <p>Estado: Conectado</p>
            <p>{respuesta.message}</p>
            <small>
              Respuesta recibida: {new Date(respuesta.timestamp).toLocaleString()}
            </small>
          </div>
        )}

        {error && (
          <div>
            <p>No se pudo conectar con el servidor.</p>
            <p>{error}</p>
          </div>
        )}
      </section>
    </main>
  );
}

export default App;

