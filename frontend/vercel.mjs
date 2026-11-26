const backendUrl = process.env.SIGC_BACKEND_URL?.trim();

const rewrites = [];

if (backendUrl) {
  let backend;

  try {
    backend = new URL(backendUrl);
  } catch {
    throw new Error("SIGC_BACKEND_URL no contiene una URL valida.");
  }

  if (
    backend.protocol !== "https:" ||
    backend.username ||
    backend.password ||
    backend.pathname !== "/" ||
    backend.search ||
    backend.hash
  ) {
    throw new Error(
      "SIGC_BACKEND_URL debe ser un origen HTTPS sin credenciales, rutas ni parametros."
    );
  }

  rewrites.push({
    source: "/api/:path*",
    destination: `${backend.origin}/api/:path*`,
  });
}

export const config = {
  rewrites,
};