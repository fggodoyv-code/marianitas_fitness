const remitenteGmailRutina = "marianitasfitness@gmail.com";
const idClienteGmailRutina = "997680503458-8pa8ng9bjcrc6bjp1kj1jepr2mab23g3.apps.googleusercontent.com";
const permisoGmailRutina = "https://www.googleapis.com/auth/gmail.send";

function autorizarGmailRutina() {
  const { protocol, hostname, origin } = window.location;
  const desarrolloLocal = protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(hostname);
  if (protocol !== "https:" && !desarrolloLocal) {
    return Promise.reject(new Error("Para autorizar Gmail, abre el panel publicado en GitHub Pages desde tu navegador. Google no acepta el panel abierto como archivo local."));
  }
  return new Promise((resolver, rechazar) => {
    const oauth = window.google?.accounts?.oauth2;
    if (!oauth) {
      rechazar(new Error("Google todavía no está disponible. Recarga el panel para volver a intentarlo."));
      return;
    }
    const cliente = oauth.initTokenClient({
      client_id: idClienteGmailRutina,
      scope: permisoGmailRutina,
      hint: remitenteGmailRutina,
      include_granted_scopes: false,
      callback: (respuesta) => {
        if (respuesta.access_token && oauth.hasGrantedAllScopes(respuesta, permisoGmailRutina)) {
          resolver(respuesta.access_token);
        } else if (["origin_mismatch", "invalid_request", "redirect_uri_mismatch"].includes(respuesta.error)) {
          rechazar(new Error(`Google rechazó la autorización. Revisa que ${origin} figure en Orígenes autorizados de JavaScript del cliente OAuth.`));
        } else {
          rechazar(new Error("Google no concedió el permiso de envío. Autoriza la cuenta de Marianitas Fitness."));
        }
      },
      error_callback: () => rechazar(new Error("La autorización de Gmail se cerró o no se pudo abrir.")),
    });
    cliente.requestAccessToken();
  });
}

function codificarBase64Gmail(bytes) {
  let binario = "";
  for (let inicio = 0; inicio < bytes.length; inicio += 8192) {
    binario += String.fromCharCode(...bytes.subarray(inicio, inicio + 8192));
  }
  return btoa(binario);
}

function codificarParteGmail(bytes) {
  return codificarBase64Gmail(bytes).match(/.{1,76}/g)?.join("\r\n") ?? "";
}

function codificarAsuntoGmail(asunto, utf8) {
  const bloques = [];
  let bloque = "";
  for (const caracter of asunto) {
    if (utf8.encode(bloque + caracter).length > 36) {
      bloques.push(bloque);
      bloque = "";
    }
    bloque += caracter;
  }
  bloques.push(bloque);
  return bloques.map((texto) => `=?UTF-8?B?${codificarBase64Gmail(utf8.encode(texto))}?=`).join("\r\n ");
}

async function enviarGmailRutina(token, destino, asunto, mensaje, adjunto) {
  if (!/^[^\s@,<>]+@[^\s@,<>]+$/.test(destino)) throw new Error("Ingresa un correo de destino válido.");
  const utf8 = new TextEncoder();
  const encabezado = [
    `From: Marianitas Fitness <${remitenteGmailRutina}>`,
    `To: ${destino}`,
    "Subject: " + codificarAsuntoGmail(asunto || "Tu rutina semanal | Marianitas Fitness", utf8),
    "MIME-Version: 1.0",
  ];
  const texto = [
    'Content-Type: text/plain; charset="UTF-8"',
    "Content-Transfer-Encoding: base64",
    "",
    codificarParteGmail(utf8.encode(mensaje)),
  ];
  if (adjunto) {
    const limite = "marianitas-" + crypto.randomUUID();
    const archivo = codificarParteGmail(new Uint8Array(await adjunto.arrayBuffer()));
    encabezado.push(
      `Content-Type: multipart/mixed; boundary="${limite}"`, "",
      "--" + limite, ...texto,
      "--" + limite, 'Content-Type: text/html; name="marianitas-fitness-rutina.html"',
      'Content-Disposition: attachment; filename="marianitas-fitness-rutina.html"',
      "Content-Transfer-Encoding: base64", "", archivo,
      "--" + limite + "--"
    );
  } else {
    encabezado.push(...texto);
  }
  const raw = codificarBase64Gmail(utf8.encode(encabezado.join("\r\n")))
    .replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  const usuario = encodeURIComponent(remitenteGmailRutina);
  const respuesta = await fetch(`https://gmail.googleapis.com/gmail/v1/users/${usuario}/messages/send`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ raw }),
  });
  if (!respuesta.ok) {
    if (respuesta.status === 401 || respuesta.status === 403) {
      throw new Error("Gmail rechazó la autorización. Asegúrate de elegir marianitasfitness@gmail.com y conceder permiso de envío.");
    }
    if (respuesta.status === 413) throw new Error("El archivo es demasiado grande para Gmail. Comparte un enlace o reduce el tamaño del material.");
    throw new Error("Gmail no confirmó el envío. Revisa Enviados antes de volver a intentarlo.");
  }
}
