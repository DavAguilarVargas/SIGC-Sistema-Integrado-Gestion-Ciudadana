import { pool } from "./database.js";

// Ejecutar una operacion completa sobre una unica conexion.
export async function ejecutarTransaccion(operacion) {
  if (typeof operacion !== "function") {
    throw new TypeError("La operacion debe ser una funcion.");
  }

  const client = await pool.connect();

  let transaccionActiva = false;
  let errorRollback = null;

  try {
    await client.query("BEGIN");
    transaccionActiva = true;

    const resultado = await operacion(client);

    await client.query("COMMIT");
    transaccionActiva = false;

    return resultado;

  } catch (error) {
    if (transaccionActiva) {
      try {
        await client.query("ROLLBACK");
        transaccionActiva = false;

      } catch (rollbackError) {
        errorRollback = rollbackError;

        console.error(
          "No fue posible revertir la transaccion:",
          rollbackError.message
        );
      }
    }

    throw error;

  } finally {
    // Si ROLLBACK fallo, descartar la conexion.
    client.release(errorRollback || undefined);
  }
}

// Establecer el hash de una sesion autenticada.
// El valor solo permanece durante la transaccion actual.
export async function establecerContextoSesion(client, tokenHash) {
  if (!client || typeof client.query !== "function") {
    throw new TypeError("Se requiere un cliente PostgreSQL valido.");
  }

  if (
    typeof tokenHash !== "string" ||
    tokenHash.trim() === ""
  ) {
    throw new TypeError("El hash de sesion no es valido.");
  }

  await client.query(
    "SELECT set_config('app.session_hash', $1, true)",
    [tokenHash]
  );
}


