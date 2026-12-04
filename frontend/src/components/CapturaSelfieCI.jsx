import { useState, useRef, useEffect, useCallback } from "react";

export default function CapturaSelfieCI({
  onConfirmarCaptura,
  onCancelar,
  enviando = false,
}) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);

  const [camaraLista, setCamaraLista] = useState(false);
  const [errorCamara, setErrorCamara] = useState("");
  const [fotoBlob, setFotoBlob] = useState(null);
  const [vistaPreviaUrl, setVistaPreviaUrl] = useState("");

  const detenerCamara = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setCamaraLista(false);
  }, []);

  const iniciarCamara = useCallback(async () => {
    setErrorCamara("");
    setCamaraLista(false);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: "user",
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      });

      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
        setCamaraLista(true);
      }
    } catch {
      setErrorCamara(
        "No se pudo acceder a la cámara. Autoriza el permiso en tu navegador (no se permite subir fotos de galería)."
      );
    }
  }, []);

  useEffect(() => {
    if (!fotoBlob) {
      iniciarCamara();
    }
    return () => {
      detenerCamara();
    };
  }, [fotoBlob, iniciarCamara, detenerCamara]);

  useEffect(() => {
    return () => {
      if (vistaPreviaUrl) {
        URL.revokeObjectURL(vistaPreviaUrl);
      }
    };
  }, [vistaPreviaUrl]);

  function capturarFotografia() {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || !camaraLista) return;

    canvas.width = video.videoWidth || 960;
    canvas.height = video.videoHeight || 720;

    const ctx = canvas.getContext("2d");
    // Capturamos sin invertir horizontalmente para que el texto del CI sea legible
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        detenerCamara();
        const url = URL.createObjectURL(blob);
        setFotoBlob(blob);
        setVistaPreviaUrl(url);
      },
      "image/jpeg",
      0.88
    );
  }

  function repetirFotografia() {
    if (vistaPreviaUrl) {
      URL.revokeObjectURL(vistaPreviaUrl);
    }
    setVistaPreviaUrl("");
    setFotoBlob(null);
  }

  async function manejarEnvio() {
    if (!fotoBlob || enviando) return;
    await onConfirmarCaptura(fotoBlob);
  }

  return (
    <div style={styles.contenedor}>
      <div style={styles.instruccionBox}>
        <strong>Verificación biométrica en vivo</strong>
        <p style={styles.instruccionTexto}>
          Ubica tu rostro dentro del óvalo y sostén el anverso de tu{" "}
          <strong>Cédula de Identidad</strong> dentro del recuadro con buena
          iluminación.
        </p>
      </div>

      {errorCamara ? (
        <div style={styles.errorBox}>
          <p style={{ margin: "0 0 10px" }}>{errorCamara}</p>
          <button
            type="button"
            onClick={iniciarCamara}
            style={styles.btnSecundario}
          >
            Reintentar permiso de cámara
          </button>
        </div>
      ) : !fotoBlob ? (
        <div style={styles.visorContenedor}>
          <video
            ref={videoRef}
            playsInline
            muted
            style={styles.videoEspejo}
          />
          {/* Guía visual superpuesta tipo banca móvil */}
          <div style={styles.guiaOverlay}>
            <div style={styles.guiaRostro}>
              <span style={styles.guiaEtiqueta}>Rostro</span>
            </div>
            <div style={styles.guiaCarnet}>
              <span style={styles.guiaEtiqueta}>Anverso CI</span>
            </div>
          </div>
        </div>
      ) : (
        <div style={styles.visorContenedor}>
          <img
            src={vistaPreviaUrl}
            alt="Vista previa de verificación biométrica"
            style={styles.imagenPrevia}
          />
        </div>
      )}

      <canvas ref={canvasRef} style={{ display: "none" }} />

      <div style={styles.acciones}>
        <button
          type="button"
          onClick={() => {
            detenerCamara();
            onCancelar?.();
          }}
          disabled={enviando}
          style={styles.btnSecundario}
        >
          Volver
        </button>

        {!fotoBlob ? (
          <button
            type="button"
            onClick={capturarFotografia}
            disabled={!camaraLista || enviando}
            style={styles.btnPrimario}
          >
            Tomar fotografía
          </button>
        ) : (
          <>
            <button
              type="button"
              onClick={repetirFotografia}
              disabled={enviando}
              style={styles.btnSecundario}
            >
              Repetir foto
            </button>
            <button
              type="button"
              onClick={manejarEnvio}
              disabled={enviando}
              style={styles.btnPrimario}
            >
              {enviando ? "Verificando biometría..." : "Confirmar y activar"}
            </button>
          </>
        )}
      </div>
    </div>
  );
}

const styles = {
  contenedor: {
    display: "flex",
    flexDirection: "column",
    gap: "12px",
  },
  instruccionBox: {
    backgroundColor: "var(--color-info-bg)",
    border: "1px solid var(--color-info)",
    borderRadius: "8px",
    padding: "10px 12px",
    fontSize: "0.85rem",
    color: "var(--color-info)",
  },
  instruccionTexto: {
    margin: "4px 0 0",
    lineHeight: 1.4,
  },
  visorContenedor: {
    position: "relative",
    width: "100%",
    aspectRatio: "4 / 3",
    backgroundColor: "var(--color-brand-dark)",
    borderRadius: "10px",
    overflow: "hidden",
  },
  videoEspejo: {
    width: "100%",
    height: "100%",
    objectFit: "cover",
    transform: "scaleX(-1)",
  },
  imagenPrevia: {
    width: "100%",
    height: "100%",
    objectFit: "cover",
  },
  guiaOverlay: {
    position: "absolute",
    inset: 0,
    display: "flex",
    alignItems: "center",
    justifyContent: "space-around",
    padding: "16px",
    pointerEvents: "none",
    background: "var(--color-overlay)",
  },
  guiaRostro: {
    width: "36%",
    height: "68%",
    border: "2px dashed var(--color-info)",
    borderRadius: "50%",
    display: "flex",
    alignItems: "flex-end",
    justifyContent: "center",
    paddingBottom: "8px",
  },
  guiaCarnet: {
    width: "44%",
    height: "44%",
    border: "2px dashed var(--color-success)",
    borderRadius: "8px",
    display: "flex",
    alignItems: "flex-end",
    justifyContent: "center",
    paddingBottom: "6px",
  },
  guiaEtiqueta: {
    fontSize: "0.72rem",
    fontWeight: 600,
    color: "var(--color-text-on-dark)",
    backgroundColor: "var(--color-brand-dark)",
    padding: "2px 8px",
    borderRadius: "999px",
  },
  errorBox: {
    backgroundColor: "var(--color-error-bg)",
    border: "1px solid var(--color-error)",
    color: "var(--color-error)",
    borderRadius: "8px",
    padding: "14px",
    fontSize: "0.85rem",
    textAlign: "center",
  },
  acciones: {
    display: "flex",
    justifyContent: "flex-end",
    gap: "8px",
    marginTop: "4px",
  },
  btnPrimario: {
    backgroundColor: "var(--color-brand-primary)",
    color: "var(--color-text-on-dark)",
    border: "none",
    padding: "10px 14px",
    borderRadius: "8px",
    fontWeight: 600,
    cursor: "pointer",
  },
  btnSecundario: {
    backgroundColor: "var(--color-surface)",
    color: "var(--color-text-secondary)",
    border: "1px solid var(--color-border-input)",
    padding: "10px 14px",
    borderRadius: "8px",
    fontWeight: 600,
    cursor: "pointer",
  },
};