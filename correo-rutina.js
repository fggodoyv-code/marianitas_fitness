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
  gmail: "Hola, {nombre}.\n\nTe comparto tu rutina semanal.\n{enlace}\n{adjunto}\n\nMarianitas Fitness",
  whatsapp: "Hola, {nombre}. Te comparto tu rutina semanal.\n{enlace}\n{adjunto}\n\nMarianitas Fitness",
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
  botonAbrirEnvioRutina.disabled = !Object.values(rutinaParaCorreo.semana ?? {}).some((ejercicios) => ejercicios?.length);
  estadoCorreoRutina.textContent = botonAbrirEnvioRutina.disabled
    ? "Guarda al menos un ejercicio en la rutina de este cliente antes de enviarla."
    : "";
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

function convertirArchivoRutina(archivo) {
  return new Promise((resolver, rechazar) => {
    const lector = new FileReader();
    lector.onload = () => resolver(lector.result);
    lector.onerror = () => rechazar(lector.error);
    lector.readAsDataURL(archivo);
  });
}

async function prepararAdjuntoRutina({ nombre, semana }) {
  const pagina = document.implementation.createHTMLDocument("Tu rutina semanal | Marianitas Fitness");
  pagina.documentElement.lang = "es";
  const agregar = (padre, etiqueta, texto) => {
    const elemento = pagina.createElement(etiqueta);
    if (texto) elemento.textContent = texto;
    padre.append(elemento);
    return elemento;
  };
  const charset = pagina.createElement("meta");
  charset.setAttribute("charset", "utf-8");
  pagina.head.prepend(charset);
  const viewport = agregar(pagina.head, "meta");
  viewport.name = "viewport";
  viewport.content = "width=device-width, initial-scale=1";
  agregar(pagina.head, "style", `
    *{box-sizing:border-box}
    body{margin:0;background:#fff6fa;color:#301221;font:1rem/1.55 system-ui,sans-serif}
    main{max-width:48rem;margin:auto;padding:1rem}
    header,section,details{border:1px solid #f4d1e0;border-radius:1rem;padding:1rem;margin:1rem 0;background:#fff}
    header{background:#ffe2ef} h1,h2,h3,p{margin:.3rem 0 .7rem}
    h1{line-height:1.1} strong,a,summary{color:#a51858} summary{cursor:pointer}
    ol{padding-inline-start:1.5rem} li+li{margin-top:1.2rem;padding-top:1rem;border-top:1px solid #f4d1e0}
    li p{white-space:pre-wrap;overflow-wrap:anywhere} img,video{display:block;max-width:100%;max-height:28rem;margin-top:.7rem}
    nav{display:flex;flex-wrap:wrap;gap:.5rem 1rem}
  `);
  const principal = agregar(pagina.body, "main");
  const cabecera = agregar(principal, "header");
  agregar(cabecera, "p", "Marianitas Fitness");
  agregar(cabecera, "h1", "Tu rutina semanal");
  agregar(cabecera, "p", nombre);
  const dias = [
    ["lunes", "Lunes"], ["martes", "Martes"], ["miercoles", "Miércoles"], ["jueves", "Jueves"],
    ["viernes", "Viernes"], ["sabado", "Sábado"], ["domingo", "Domingo"],
  ];
  const navegacion = agregar(principal, "nav");
  navegacion.setAttribute("aria-label", "Días de entrenamiento");
  const materiales = new Map();
  for (const [clave, dia] of dias) {
    const ejercicios = semana[clave] ?? [];
    if (!ejercicios.length) continue;
    agregar(navegacion, "a", dia).href = "#" + clave;
    const seccion = agregar(principal, "section");
    seccion.id = clave;
    agregar(seccion, "h2", dia);
    const lista = agregar(seccion, "ol");
    for (const ejercicio of ejercicios) {
      const item = agregar(lista, "li");
      agregar(item, "h3", ejercicio.nombre);
      const descanso = [
        ejercicio.descansoMinutos && `${ejercicio.descansoMinutos} min`,
        ejercicio.descansoSegundos && `${ejercicio.descansoSegundos} s`,
      ].filter(Boolean).join(" ");
      const datos = [
        ejercicio.equipo && `Equipamiento: ${ejercicio.equipo}`,
        ejercicio.series && `Series: ${ejercicio.series}`,
        ejercicio.repeticiones && `Repeticiones: ${ejercicio.repeticiones}`,
        ejercicio.peso && `Peso: ${ejercicio.peso}`,
        descanso && `Descanso: ${descanso}`,
      ].filter(Boolean);
      if (datos.length) agregar(item, "p", datos.join(" · "));
      if (ejercicio.notas) {
        agregar(item, "strong", "Cómo hacerlo");
        agregar(item, "p", ejercicio.notas);
      }
      if (ejercicio.indicacion) {
        agregar(item, "strong", "Indicación para ti");
        agregar(item, "p", ejercicio.indicacion);
      }
      const url = enlaceMaterial(ejercicio.material);
      if (url) agregar(agregar(item, "p"), "a", "Abrir material explicativo").href = url;
      if (ejercicio.archivo?.id) {
        const id = ejercicio.archivo.id;
        if (!materiales.has(id)) materiales.set(id, { ejercicio, enlace: `material-${materiales.size + 1}` });
        const etiqueta = ejercicio.archivo.tipo?.startsWith("video/") ? "Ver video" : "Ver foto";
        agregar(agregar(item, "p"), "a", etiqueta).href = "#" + materiales.get(id).enlace;
      }
    }
  }
  let faltantes = 0;
  if (materiales.size) {
    const seccion = agregar(principal, "section");
    agregar(seccion, "h2", "Fotos y videos");
    for (const [id, { ejercicio, enlace }] of materiales) {
      const bloque = agregar(seccion, "div");
      bloque.id = enlace;
      agregar(bloque, "h3", ejercicio.nombre);
      try {
        const archivo = await operarArchivoEjercicio("readonly", (almacen) => almacen.get(id));
        if (!archivo || !/^(image|video)\//.test(archivo.type)) throw new Error("Archivo no disponible");
        const datos = await convertirArchivoRutina(archivo);
        if (archivo.type.startsWith("video/")) {
          const video = agregar(bloque, "video");
          video.controls = true;
          video.preload = "none";
          video.src = datos;
        } else {
          const foto = agregar(bloque, "img");
          foto.alt = `Foto explicativa de ${ejercicio.nombre}`;
          foto.src = datos;
        }
      } catch {
        faltantes++;
        agregar(bloque, "p", "Este archivo no estaba disponible al preparar la rutina.");
      }
    }
  }
  const archivo = new Blob(["<!doctype html>\n", pagina.documentElement.outerHTML], { type: "text/html;charset=utf-8" });
  return { archivo, faltantes };
}

async function prepararDescargaWhatsApp() {
  const rutina = rutinaParaCorreo;
  botonAbrirEnvioRutina.disabled = canalCompartirRutina.disabled = true;
  estadoCorreoRutina.textContent = "Preparando la rutina…";
  try {
    const { archivo, faltantes } = await prepararAdjuntoRutina(rutina);
    if (!dialogoCorreoRutina.open || rutina !== rutinaParaCorreo) return;
    const url = URL.createObjectURL(archivo);
    const enlace = document.createElement("a");
    enlace.href = url;
    enlace.download = "marianitas-fitness-rutina.html";
    enlace.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    estadoCorreoRutina.textContent = faltantes
      ? "Rutina descargada. Algunos archivos no estaban disponibles."
      : "Rutina descargada. Adjunta el archivo en el chat de WhatsApp.";
  } catch {
    estadoCorreoRutina.textContent = "No se pudo preparar la rutina.";
  } finally {
    botonAbrirEnvioRutina.disabled = canalCompartirRutina.disabled = false;
  }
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
    const adjunto = await prepararAdjuntoRutina(rutinaParaCorreo);
    await enviarGmailRutina(token, destino, asunto, mensaje, adjunto.archivo);
    estadoCorreoRutina.textContent = adjunto.faltantes
      ? `Correo enviado a ${destino}. Algunos archivos no estaban disponibles al preparar la rutina.`
      : `Correo enviado a ${destino}.`;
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
    adjunto: "La rutina va adjunta. Descárgala y ábrela en el navegador.",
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
    prepararDescargaWhatsApp();
    return;
  }
});
