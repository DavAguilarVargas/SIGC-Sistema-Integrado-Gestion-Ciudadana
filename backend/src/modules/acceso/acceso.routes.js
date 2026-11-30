import multer from "multer";
import { Router } from "express";
import rateLimit from "express-rate-limit";

import {
  iniciarRegistroCiudadano,
  confirmarRegistroCiudadano,
  iniciarSesion,
  obtenerSesion,
  seleccionarContexto,
  cerrarSesion,
  iniciarCiudadaniaDigital,
  confirmarCiudadaniaDigital,
} from "./acceso.controller.js";

import {
  autenticarSesion,
  validarOrigen,
  autorizarPermiso,
} from "../../middlewares/auth.middleware.js";

const router = Router();

// Máximo 5 solicitudes de registro cada 15 minutos por IP
const limitadorInicioRegistro = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message:
      "Demasiados intentos de registro. Espera 15 minutos antes de volver a intentarlo.",
  },
});
const uploadBiometria = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }, // Máximo 5 MB
  fileFilter: (_req, file, cb) => {
    const permitidos = ["image/jpeg", "image/png", "image/webp"];
    if (permitidos.includes(file.mimetype)) {
      cb(null, true);
    } else {
      const err = new Error("Solo se permiten capturas de cámara en formato JPG, PNG o WEBP.");
      err.statusCode = 400;
      cb(err);
    }
  },
});
// Máximo 10 intentos de verificación OTP cada 15 minutos por IP
const limitadorConfirmacionOtp = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message:
      "Demasiados intentos de verificacion. Espera unos minutos e intentalo nuevamente.",
  },
});

// Máximo 10 intentos de inicio de sesión cada 15 minutos por IP
const limitadorLogin = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message:
      "Demasiados intentos de inicio de sesion. Espera 15 minutos antes de continuar.",
  },
});

// Registro ciudadano en 2 pasos (SEGIP + OTP)
router.post(
  "/registro/iniciar",
  limitadorInicioRegistro,
  iniciarRegistroCiudadano
);
router.post(
  "/registro/confirmar",
  limitadorConfirmacionOtp,
  confirmarRegistroCiudadano
);

// Autenticación tradicional y gestión de sesión
router.post("/login", limitadorLogin, iniciarSesion);
router.get("/sesion", autenticarSesion, obtenerSesion);
router.post("/contexto", seleccionarContexto);
router.post("/logout", cerrarSesion);

// Ciudadanía Digital en 2 pasos (OAuth simulado + OTP 2FA al correo registrado)
router.post(
  "/ciudadania-digital/iniciar",
  limitadorLogin,
  iniciarCiudadaniaDigital
);
router.post(
  "/ciudadania-digital/confirmar",
  limitadorConfirmacionOtp,
  confirmarCiudadaniaDigital
);
// En las rutas de registro:
router.post(
  "/registro/confirmar",
  limitadorConfirmacionOtp,
  uploadBiometria.single("selfie_ci"),
  confirmarRegistroCiudadano
);

export default router;