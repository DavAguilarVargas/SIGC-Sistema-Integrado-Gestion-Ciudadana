// src/modules/acceso/notificacion.sms.js

export function normalizarCelularBolivia(celular) {
  const limpio = String(celular || "").replace(/[\s()-]/g, "");
  const coincidencia = limpio.match(/^(?:\+?591)?([67]\d{7})$/);

  if (!coincidencia) {
    return null;
  }

  return `+591${coincidencia[1]}`;
}

export function enmascararCelular(celular) {
  const normalizado = normalizarCelularBolivia(celular);
  if (!normalizado) return "+591 7***0000";

  // +59171234821 -> +591 7***4821
  const local = normalizado.slice(4); // 8 dígitos
  return `+591 ${local[0]}***${local.slice(-4)}`;
}

export async function enviarPinCelular({ celular, codigoOtp }) {
  const destino = normalizarCelularBolivia(celular);
  if (!destino) {
    throw new Error("El numero de celular registrado no es valido.");
  }

  const mensaje = `SIGC Bolivia: Tu codigo de verificacion es ${codigoOtp}. Valido por 5 minutos. No lo compartas con nadie.`;

  // Opción A: WhatsApp Cloud API (Meta)
  if (process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_PHONE_ID) {
    const resp = await fetch(
      `https://graph.facebook.com/v20.0/${process.env.WHATSAPP_PHONE_ID}/messages`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          to: destino.replace("+", ""),
          type: "text",
          text: { body: mensaje },
        }),
      }
    );

    if (!resp.ok) {
      throw new Error("No se pudo enviar el codigo por WhatsApp.");
    }
    return { canal: "WHATSAPP", destino };
  }

  // Opción B: Twilio SMS
  if (
    process.env.TWILIO_ACCOUNT_SID &&
    process.env.TWILIO_AUTH_TOKEN &&
    process.env.TWILIO_PHONE_NUMBER
  ) {
    const auth = Buffer.from(
      `${process.env.TWILIO_ACCOUNT_SID}:${process.env.TWILIO_AUTH_TOKEN}`
    ).toString("base64");

    const resp = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${process.env.TWILIO_ACCOUNT_SID}/Messages.json`,
      {
        method: "POST",
        headers: {
          Authorization: `Basic ${auth}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: new URLSearchParams({
          To: destino,
          From: process.env.TWILIO_PHONE_NUMBER,
          Body: mensaje,
        }),
      }
    );

    if (!resp.ok) {
      throw new Error("No se pudo enviar el SMS de verificacion.");
    }
    return { canal: "SMS", destino };
  }

  // Modo Desarrollo: imprime en la terminal del servidor
  console.log(
    `[DEV PIN CELULAR] Destino: ${destino} | PIN OTP: ${codigoOtp}`
  );
  return { canal: "DEV_CONSOLE", destino };
}