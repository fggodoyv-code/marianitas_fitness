const dialogoCorreoRutina = document.querySelector("#correo-rutina");
const destinoCorreoRutina = document.querySelector("#destino-rutina");
const estadoCorreoRutina = document.querySelector("#estado-correo-rutina");
const descargarRutina = document.querySelector("#descargar-rutina");
const canalCompartirRutina = document.querySelector("#canal-compartir-rutina");
const telefonoCompartirRutina = document.querySelector("#telefono-compartir-rutina");
const formatoCompartirRutina = document.querySelector("#formato-compartir-rutina");
const enlaceCompartirRutina = document.querySelector("#enlace-compartir-rutina");
const botonAbrirEnvioRutina = document.querySelector("#abrir-compartir-rutina");
const cerrarCorreoRutina = document.querySelector("#cerrar-correo-rutina");
let rutinaParaCorreo;
let enviandoGmailRutina = false;

function actualizarCanalRutina() {
  const porWhatsApp = canalCompartirRutina.value === "whatsapp";
  document.querySelector("#campo-correo-compartir").hidden = destinoCorreoRutina.disabled = porWhatsApp;
  document.querySelector("#campo-telefono-compartir").hidden = telefonoCompartirRutina.disabled = !porWhatsApp;
  botonAbrirEnvioRutina.textContent = {
    gmail: "Enviar con Gmail",
    correo: "Abrir correo",
    whatsapp: "Abrir WhatsApp",
  }[canalCompartirRutina.value];
  estadoCorreoRutina.textContent = "";
}

function abrirCorreoRutina(nombre, correo, telefono, semana) {
  rutinaParaCorreo = { nombre, semana };
  document.querySelector("#nombre-correo-rutina").textContent = nombre;
  destinoCorreoRutina.value = correo ?? "";
  telefonoCompartirRutina.value = telefono ?? "";
  telefonoCompartirRutina.setCustomValidity("");
  enlaceCompartirRutina.value = "";
  enlaceCompartirRutina.setCustomValidity("");
  formatoCompartirRutina.value = "enlace";
  canalCompartirRutina.value = correo || !telefono ? "gmail" : "whatsapp";
  actualizarCanalRutina();
  actualizarFormatoRutina();
  dialogoCorreoRutina.showModal();
}

canalCompartirRutina.addEventListener("change", actualizarCanalRutina);
telefonoCompartirRutina.addEventListener("input", () => telefonoCompartirRutina.setCustomValidity(""));
formatoCompartirRutina.addEventListener("change", actualizarFormatoRutina);
enlaceCompartirRutina.addEventListener("input", () => enlaceCompartirRutina.setCustomValidity(""));

function actualizarFormatoRutina() {
  const adjunto = formatoCompartirRutina.value === "adjunto";
  document.querySelector("#campo-enlace-compartir").hidden = enlaceCompartirRutina.disabled = adjunto;
  document.querySelector("#ayuda-adjunto-compartir").hidden = descargarRutina.hidden = !adjunto;
  estadoCorreoRutina.textContent = "";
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

descargarRutina.addEventListener("click", async () => {
  const rutina = rutinaParaCorreo;
  descargarRutina.disabled = true;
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
      : "Rutina descargada. Adjunta el archivo al correo o chat.";
  } catch {
    estadoCorreoRutina.textContent = "No se pudo preparar la rutina.";
  } finally {
    descargarRutina.disabled = false;
  }
});

cerrarCorreoRutina.addEventListener("click", () => dialogoCorreoRutina.close());
dialogoCorreoRutina.addEventListener("cancel", (evento) => {
  if (enviandoGmailRutina) evento.preventDefault();
});

async function procesarEnvioGmailRutina(destino, mensaje, porEnlace) {
  enviandoGmailRutina = true;
  botonAbrirEnvioRutina.disabled = cerrarCorreoRutina.disabled = canalCompartirRutina.disabled = formatoCompartirRutina.disabled = true;
  estadoCorreoRutina.textContent = "Autoriza la cuenta oficial en la ventana de Google.";
  try {
    const token = await autorizarGmailRutina();
    estadoCorreoRutina.textContent = "Enviando por Gmail…";
    const adjunto = porEnlace ? null : await prepararAdjuntoRutina(rutinaParaCorreo);
    await enviarGmailRutina(token, destino, mensaje, adjunto?.archivo);
    estadoCorreoRutina.textContent = adjunto?.faltantes
      ? `Correo enviado a ${destino}. Algunos archivos no estaban disponibles al preparar la rutina.`
      : `Correo enviado a ${destino}.`;
  } catch (error) {
    estadoCorreoRutina.textContent = error instanceof TypeError
      ? "Gmail no confirmó el envío. Revisa Enviados antes de volver a intentarlo."
      : error.message;
  } finally {
    enviandoGmailRutina = false;
    botonAbrirEnvioRutina.disabled = cerrarCorreoRutina.disabled = canalCompartirRutina.disabled = formatoCompartirRutina.disabled = false;
  }
}

document.querySelector("#formulario-correo-rutina").addEventListener("submit", (evento) => {
  evento.preventDefault();
  if (enviandoGmailRutina) return;
  const porEnlace = formatoCompartirRutina.value === "enlace";
  const enlace = porEnlace ? enlacePublicadoRutina(enlaceCompartirRutina.value.trim()) : "";
  if (porEnlace && !enlace) {
    enlaceCompartirRutina.setCustomValidity("Ingresa el enlace HTTPS publicado de esta rutina. La vista previa del panel solo funciona en tu navegador.");
    enlaceCompartirRutina.reportValidity();
    return;
  }
  const acceso = porEnlace
    ? `Aquí puedes abrir tu rutina semanal y ver los ejercicios con sus indicaciones:\n${enlace}`
    : "Te envío tu rutina semanal en el archivo adjunto. Descárgalo y ábrelo en el navegador para ver los ejercicios y sus indicaciones.";
  const mensaje = `Hola, ${rutinaParaCorreo.nombre}.\n\n${acceso}\n\nMarianitas Fitness`;
  if (canalCompartirRutina.value === "gmail") {
    procesarEnvioGmailRutina(destinoCorreoRutina.value.trim(), mensaje, porEnlace);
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
  const correo = encodeURIComponent(destinoCorreoRutina.value.trim()).replace("%40", "@");
  const asunto = encodeURIComponent("Tu rutina semanal | Marianitas Fitness");
  location.href = `mailto:${correo}?subject=${asunto}&body=${encodeURIComponent(mensaje)}`;
});
