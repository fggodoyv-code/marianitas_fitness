const dialogoCorreoRutina = document.querySelector("#correo-rutina");
const destinoCorreoRutina = document.querySelector("#destino-rutina");
const estadoCorreoRutina = document.querySelector("#estado-correo-rutina");
const canalCompartirRutina = document.querySelector("#canal-compartir-rutina");
const telefonoCompartirRutina = document.querySelector("#telefono-compartir-rutina");
const botonAbrirEnvioRutina = document.querySelector("#abrir-compartir-rutina");
const cerrarCorreoRutina = document.querySelector("#cerrar-correo-rutina");
const dialogoMensajesRutina = document.querySelector("#mensajes-rutina");
const formularioMensajesRutina = document.querySelector("#formulario-mensajes-rutina");
const estadoMensajesRutina = document.querySelector("#estado-mensajes-rutina");
const claveMensajesRutina = "marianitas_fitness.mensajes-rutina";
const mensajesRutinaIniciales = {
  asunto: "Tu rutina semanal | Marianitas Fitness",
  gmail: "Hola, {nombre}.\n\nPuedes abrir tu rutina semanal aquí:\n{enlace}\n\nMarianitas Fitness",
  whatsapp: "Hola, {nombre}. Aquí está tu rutina semanal:\n{enlace}\n\nMarianitas Fitness",
};
let rutinaParaCorreo;
let enviandoGmailRutina = false;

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
    estadoMensajesRutina.textContent = "Mensajes guardados.";
  } catch {
    estadoMensajesRutina.textContent = "No se pudieron guardar los mensajes en este navegador.";
  }
});

function actualizarCanalRutina() {
  const porWhatsApp = canalCompartirRutina.value === "whatsapp";
  document.querySelector("#campo-correo-compartir").hidden = destinoCorreoRutina.disabled = porWhatsApp;
  document.querySelector("#campo-telefono-compartir").hidden = telefonoCompartirRutina.disabled = !porWhatsApp;
  botonAbrirEnvioRutina.textContent = porWhatsApp ? "Enviar WhatsApp" : "Enviar Gmail";
  const hayRutina = Object.values(rutinaParaCorreo.semana ?? {}).some((ejercicios) => ejercicios?.length);
  botonAbrirEnvioRutina.disabled = !hayRutina || !rutinaParaCorreo.enlace;
  estadoCorreoRutina.textContent = !hayRutina
    ? "Guarda al menos un ejercicio en la rutina de este cliente antes de enviarla."
    : rutinaParaCorreo.enlace ? "" : "Agrega el enlace publicado de la rutina desde el lápiz de la ficha del cliente.";
}

function abrirCorreoRutina(nombre, correo, telefono, semana, enlaceRutina) {
  rutinaParaCorreo = { nombre, semana, enlace: enlacePublicadoRutina(enlaceRutina) };
  document.querySelector("#nombre-correo-rutina").textContent = nombre;
  destinoCorreoRutina.value = correo ?? "";
  telefonoCompartirRutina.value = telefono ?? "";
  telefonoCompartirRutina.setCustomValidity("");
  canalCompartirRutina.value = correo || !telefono ? "gmail" : "whatsapp";
  actualizarCanalRutina();
  dialogoCorreoRutina.showModal();
}

canalCompartirRutina.addEventListener("change", actualizarCanalRutina);
telefonoCompartirRutina.addEventListener("input", () => telefonoCompartirRutina.setCustomValidity(""));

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

cerrarCorreoRutina.addEventListener("click", () => dialogoCorreoRutina.close());
dialogoCorreoRutina.addEventListener("cancel", (evento) => {
  if (enviandoGmailRutina) evento.preventDefault();
});

async function procesarEnvioGmailRutina(destino, asunto, mensaje) {
  enviandoGmailRutina = true;
  botonAbrirEnvioRutina.disabled = cerrarCorreoRutina.disabled = canalCompartirRutina.disabled = true;
  estadoCorreoRutina.textContent = "Autoriza la cuenta oficial en la ventana de Google.";
  try {
    const token = await autorizarGmailRutina();
    estadoCorreoRutina.textContent = "Enviando por Gmail…";
    await enviarGmailRutina(token, destino, asunto, mensaje);
    estadoCorreoRutina.textContent = `Correo enviado a ${destino}.`;
  } catch (error) {
    estadoCorreoRutina.textContent = error instanceof TypeError
      ? "Gmail no confirmó el envío. Revisa Enviados antes de volver a intentarlo."
      : error.message;
  } finally {
    enviandoGmailRutina = false;
    botonAbrirEnvioRutina.disabled = cerrarCorreoRutina.disabled = canalCompartirRutina.disabled = false;
  }
}

document.querySelector("#formulario-correo-rutina").addEventListener("submit", (evento) => {
  evento.preventDefault();
  if (botonAbrirEnvioRutina.disabled) return;
  const { enlace } = rutinaParaCorreo;
  const mensajes = leerMensajesRutina();
  const variables = {
    nombre: rutinaParaCorreo.nombre,
    enlace,
  };
  const plantilla = mensajes[canalCompartirRutina.value];
  let mensaje = completarMensajeRutina(plantilla, variables);
  if (enlace && !mensaje.includes(enlace)) mensaje += "\n\n" + enlace;
  if (canalCompartirRutina.value === "gmail") {
    const asunto = completarMensajeRutina(mensajes.asunto, { nombre: variables.nombre });
    procesarEnvioGmailRutina(destinoCorreoRutina.value.trim(), asunto, mensaje);
    return;
  }
  if (canalCompartirRutina.value === "whatsapp") {
    const numero = numeroWhatsAppRutina(telefonoCompartirRutina.value);
    if (!numero) {
      telefonoCompartirRutina.setCustomValidity("Ingresa un número válido con su código de país, por ejemplo +56 9 1234 5678.");
      telefonoCompartirRutina.reportValidity();
      return;
    }
    window.open(`https://wa.me/${numero}?text=${encodeURIComponent(mensaje)}`, "_blank", "noopener,noreferrer");
    return;
  }
});
