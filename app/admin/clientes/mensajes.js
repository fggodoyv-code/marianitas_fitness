const dialogoCorreoRutina = document.querySelector("#correo-rutina");
const formularioCorreoRutina = document.querySelector("#formulario-correo-rutina");
const borradorCorreoRutina = document.querySelector("#borrador-correo-rutina");
const estadoCorreoRutina = document.querySelector("#estado-correo-rutina");
const botonAbrirEnvioRutina = formularioCorreoRutina.querySelector('button[type="submit"]');
const cerrarCorreoRutina = document.querySelector("#cerrar-correo-rutina");
const dialogoWhatsAppRutina = document.querySelector("#whatsapp-rutina");
const formularioWhatsAppRutina = document.querySelector("#formulario-whatsapp-rutina");
const dialogoMensajesRutina = document.querySelector("#mensajes-rutina");
const formularioMensajesRutina = document.querySelector("#formulario-mensajes-rutina");
const estadoMensajesRutina = document.querySelector("#estado-mensajes-rutina");
const claveMensajesRutina = "marianitas_fitness.mensajes-rutina";
const mensajesRutinaIniciales = {
  asunto: "Tu rutina semanal | Marianitas Fitness",
  gmail: "Hola, {nombre}.\n\nPuedes abrir tu rutina semanal aquí:\n{enlace}\n\nMarianitas Fitness",
  whatsapp: "Hola, {nombre}. Aquí está tu rutina semanal:\n{enlace}\n\nMarianitas Fitness",
};
let enviandoGmailRutina = false;
let mensajeWhatsAppRutina = "";

function leerMensajesRutina() {
  try {
    const guardados = JSON.parse(localStorage.getItem(claveMensajesRutina) ?? "{}");
    return { ...mensajesRutinaIniciales, ...guardados };
  } catch {
    return mensajesRutinaIniciales;
  }
}

function completarMensajeRutina(plantilla, variables) {
  return plantilla.replace(/\{(nombre|enlace|adjunto)\}/g, (_, clave) => variables[clave] ?? "")
    .replace(/\n{3,}/g, "\n\n").trim();
}

document.querySelector("#editar-mensajes-rutina").addEventListener("click", () => {
  const mensajes = leerMensajesRutina();
  for (const campo of Object.keys(mensajesRutinaIniciales)) {
    formularioMensajesRutina.elements[campo].value = mensajes[campo];
  }
  estadoMensajesRutina.textContent = "";
  dialogoMensajesRutina.showModal();
});
document.querySelector("#cerrar-mensajes-rutina").addEventListener("click", () => dialogoMensajesRutina.close());
formularioMensajesRutina.addEventListener("submit", (evento) => {
  evento.preventDefault();
  const mensajes = Object.fromEntries([...new FormData(formularioMensajesRutina)]
    .map(([campo, valor]) => [campo, valor.trim()]));
  if (Object.keys(mensajesRutinaIniciales).some((campo) => !mensajes[campo])) {
    estadoMensajesRutina.textContent = "Completa el asunto y los dos mensajes.";
    return;
  }
  try {
    localStorage.setItem(claveMensajesRutina, JSON.stringify(mensajes));
    avisarDatosGuardados();
    estadoMensajesRutina.textContent = "Mensajes guardados.";
  } catch {
    estadoMensajesRutina.textContent = "No se pudieron guardar los mensajes en este navegador.";
  }
});

function abrirCorreoRutina(cliente, rutinaSeleccionada) {
  const nombre = nombreCompleto(cliente);
  const mensajes = leerMensajesRutina();
  const campos = formularioCorreoRutina.elements;
  formularioCorreoRutina.reset();
  document.querySelector("#nombre-correo-rutina").textContent = nombre;
  campos.destino.value = valorFicha(cliente, "correo") ?? "";
  campos.asunto.value = completarMensajeRutina(mensajes.asunto, { nombre });
  campos.mensaje.value = completarMensajeRutina(mensajes.gmail, { nombre, enlace: "{enlace}" });
  const opciones = [new Option("Sin enlace de rutina", "")];
  for (const rutina of rutinasDeCliente(cliente)) {
    const enlace = enlacePublicadoRutina(rutina.enlaceRutina);
    if (enlace && hayEjerciciosEnRutina(rutina)) opciones.push(new Option(rutina.titulo, enlace));
  }
  campos.rutina.replaceChildren(...opciones);
  const enlaceElegido = rutinaSeleccionada && enlacePublicadoRutina(rutinaSeleccionada.enlaceRutina);
  if (enlaceElegido && opciones.some((opcion) => opcion.value === enlaceElegido)) {
    campos.rutina.value = enlaceElegido;
  } else if (!rutinaSeleccionada && opciones.length === 2) {
    campos.rutina.value = opciones[1].value;
  }
  estadoCorreoRutina.textContent = rutinaSeleccionada && !campos.rutina.value
    ? "Esta rutina aún no tiene un enlace publicado. Puedes adjuntar un archivo al correo."
    : "";
  botonAbrirEnvioRutina.disabled = false;
  dialogoCorreoRutina.showModal();
}

function enlacePublicadoRutina(texto) {
  try {
    const url = new URL(texto);
    const vistaLocal = url.pathname.endsWith("/rutina-cliente.html") &&
      (url.origin === location.origin || url.hostname === "fggodoyv-code.github.io");
    if (url.protocol === "https:" && !url.username && !url.password && !vistaLocal) return url.href;
  } catch {
    return "";
  }
  return "";
}

function numeroWhatsAppRutina(texto) {
  const limpio = texto.trim().replace(/[\s()-]/g, "");
  if (/^\+?[1-9][0-9]{7,14}$/.test(limpio)) {
    if (!limpio.startsWith("+") && limpio.length === 9) return "56" + limpio;
    return limpio.replace(/^\+/, "");
  }
  return "";
}

function abrirWhatsAppRutina(cliente, rutina) {
  const enlace = enlacePublicadoRutina(rutina.enlaceRutina);
  if (!enlace) return "Publica la rutina antes de enviarla por WhatsApp.";
  mensajeWhatsAppRutina = completarMensajeRutina(leerMensajesRutina().whatsapp, { nombre: nombreCompleto(cliente), enlace });
  if (!mensajeWhatsAppRutina.includes(enlace)) mensajeWhatsAppRutina += "\n\n" + enlace;
  const telefono = formularioWhatsAppRutina.elements.telefono;
  telefono.value = cliente.telefono ?? "";
  telefono.setCustomValidity("");
  dialogoWhatsAppRutina.showModal();
  return "";
}

formularioWhatsAppRutina.elements.telefono.addEventListener("input", (evento) => evento.target.setCustomValidity(""));
formularioWhatsAppRutina.addEventListener("submit", (evento) => {
  if (evento.submitter?.formMethod === "dialog") return;
  evento.preventDefault();
  const telefono = formularioWhatsAppRutina.elements.telefono;
  const numero = numeroWhatsAppRutina(telefono.value);
  if (!numero) {
    telefono.setCustomValidity("Ingresa un número válido con código de país, por ejemplo +56 9 1234 5678.");
    telefono.reportValidity();
    return;
  }
  window.open(`https://wa.me/${numero}?text=${encodeURIComponent(mensajeWhatsAppRutina)}`, "_blank", "noopener,noreferrer");
});

cerrarCorreoRutina.addEventListener("click", () => dialogoCorreoRutina.close());
dialogoCorreoRutina.addEventListener("cancel", (evento) => {
  if (enviandoGmailRutina) evento.preventDefault();
});

async function procesarEnvioGmailRutina(destino, asunto, mensaje, adjunto) {
  enviandoGmailRutina = true;
  botonAbrirEnvioRutina.disabled = cerrarCorreoRutina.disabled = borradorCorreoRutina.disabled = true;
  let enviado = false;
  estadoCorreoRutina.textContent = "Autoriza la cuenta oficial en la ventana de Google.";
  try {
    const token = await autorizarGmailRutina();
    estadoCorreoRutina.textContent = "Enviando por Gmail…";
    await enviarGmailRutina(token, destino, asunto, mensaje, adjunto);
    enviado = true;
    estadoCorreoRutina.textContent = `Correo enviado a ${destino}.`;
  } catch (error) {
    estadoCorreoRutina.textContent = error instanceof TypeError
      ? "Gmail no confirmó el envío. Revisa Enviados antes de volver a intentarlo."
      : error.message;
  } finally {
    enviandoGmailRutina = false;
    botonAbrirEnvioRutina.disabled = enviado;
    cerrarCorreoRutina.disabled = borradorCorreoRutina.disabled = false;
  }
}

formularioCorreoRutina.addEventListener("submit", (evento) => {
  evento.preventDefault();
  if (botonAbrirEnvioRutina.disabled) return;
  const { destino, asunto, mensaje: cuerpo, rutina, adjunto } = formularioCorreoRutina.elements;
  const archivo = adjunto.files[0];
  if (archivo && archivo.size > 10_000_000) {
    estadoCorreoRutina.textContent = "El archivo debe pesar 10 MB o menos.";
    adjunto.focus();
    return;
  }
  const enlace = enlacePublicadoRutina(rutina.value);
  let mensaje = cuerpo.value.replaceAll("{enlace}", enlace).trim();
  if (enlace && !mensaje.includes(enlace)) mensaje += "\n\n" + enlace;
  if (!mensaje || !asunto.value.trim()) {
    estadoCorreoRutina.textContent = "Completa el asunto y el mensaje.";
    return;
  }
  procesarEnvioGmailRutina(destino.value.trim(), asunto.value.trim(), mensaje, archivo);
});
