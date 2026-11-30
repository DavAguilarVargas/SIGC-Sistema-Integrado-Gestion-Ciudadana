import { useCallback, useEffect, useState } from "react";
import {
  listarNotificaciones,
  marcarNotificacionLeida,
  marcarTodasLeidas,
} from "./notificaciones.api";

function mensajeDeError(error) {
  return (
    error?.response?.data?.message ||
    "No se pudieron cargar las notificaciones."
  );
}

// Carga las notificaciones y las actualiza cada cierto tiempo.
export function useNotificaciones(intervaloMs = 60000) {
  const [notificaciones, setNotificaciones] = useState([]);
  const [noLeidas, setNoLeidas] = useState(0);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");

  const recargar = useCallback(async () => {
    try {
      const datos = await listarNotificaciones({ limite: 50 });
      setNotificaciones(datos.items);
      setNoLeidas(datos.no_leidas);
      setError("");
    } catch (err) {
      setError(mensajeDeError(err));
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    const primera = setTimeout(recargar, 0);
    const periodica = setInterval(recargar, intervaloMs);

    return () => {
      clearTimeout(primera);
      clearInterval(periodica);
    };
  }, [recargar, intervaloMs]);

  const marcarLeida = useCallback(async (idNotificacion) => {
    try {
      await marcarNotificacionLeida(idNotificacion);

      setNotificaciones((actuales) =>
        actuales.map((n) =>
          n.id_notificacion === idNotificacion
            ? { ...n, estado: "LEIDA", no_leida: false }
            : n,
        ),
      );
      setNoLeidas((actual) => Math.max(0, actual - 1));
    } catch (err) {
      setError(mensajeDeError(err));
    }
  }, []);

  const marcarTodas = useCallback(async () => {
    try {
      await marcarTodasLeidas();

      setNotificaciones((actuales) =>
        actuales.map((n) => ({ ...n, estado: "LEIDA", no_leida: false })),
      );
      setNoLeidas(0);
    } catch (err) {
      setError(mensajeDeError(err));
    }
  }, []);

  return {
    notificaciones,
    noLeidas,
    cargando,
    error,
    recargar,
    marcarLeida,
    marcarTodas,
  };
}
