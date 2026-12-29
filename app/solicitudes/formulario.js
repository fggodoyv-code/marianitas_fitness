const formularioSolicitud = document.querySelector("#formulario-solicitud");
const estadoSolicitud = document.querySelector("#estado-solicitud");
const activarCuentaSolicitud = document.querySelector("#activar-cuenta-solicitud");
const nacimientoSolicitud = formularioSolicitud.elements.nacimiento;
const telefonoSolicitud = formularioSolicitud.elements.telefono;
const enviarSolicitud = document.querySelector("#enviar-solicitud");
const pasosSolicitud = [...formularioSolicitud.querySelectorAll("[data-paso]")];
const avancePasos = [...document.querySelectorAll("#pasos-solicitud li")];
const pasoAnterior = document.querySelector("#paso-anterior");
const pasoSiguiente = document.querySelector("#paso-siguiente");
const errorSolicitud = document.querySelector("#error-solicitud");
const bloqueGoogleSolicitud = document.querySelector("#bloque-google-solicitud");
let pasoActual = 0;
let usuarioSolicitud;
let envioPendiente;

telefonoSolicitud.addEventListener("input", () => {
  if (telefonoSolicitud.value.startsWith("+56")) {
    telefonoSolicitud.value = telefonoSolicitud.value.slice(3).trimStart();
  }
});

function normalizarNombre(texto) {
  return texto.toLocaleLowerCase("es").replace(/(^|[\s'’-])(\p{L})/gu,
    (_, separador, letra) => separador + letra.toLocaleUpperCase("es"))
    .replace(/\s+/g, " ");
}

function convertirNacimiento(texto) {
  const partes = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(texto);
  if (!partes || partes[3] === "0000") return null;
  const [, dia, mes, anio] = partes;
  const iso = `${anio}-${mes}-${dia}`;
  const fecha = new Date(`${iso}T00:00:00Z`);
  return Number.isNaN(fecha.getTime()) || fecha.toISOString().slice(0, 10) !== iso ? null : iso;
}

function mostrarDetalle(selector, detalle, obligatorio = false) {
  const campo = formularioSolicitud.elements[selector];
  const entrada = formularioSolicitud.elements[detalle];
  const actualizar = () => {
    entrada.disabled = campo.value !== "Sí";
    entrada.required = obligatorio && !entrada.disabled;
    entrada.closest("label").hidden = entrada.disabled;
  };
  campo.addEventListener("change", actualizar);
  return actualizar;
}

const actualizarHistorial = mostrarDetalle("experiencia", "historial");
const actualizarCondicion = mostrarDetalle("condicionMedica", "limitaciones", true);
const grupoAlimentacion = document.querySelector("#campo-detalle-alimentacion");
const opcionOtros = document.querySelector("#alimentacion-otros");
const otraAlimentacion = formularioSolicitud.elements.otraAlimentacion;

function actualizarAlimentacion() {
  const tienePreferencias = formularioSolicitud.elements.alimentacion.value === "Sí";
  grupoAlimentacion.hidden = grupoAlimentacion.disabled = !tienePreferencias;
  const especificar = tienePreferencias && opcionOtros.checked;
  otraAlimentacion.closest("label").hidden = otraAlimentacion.disabled = !especificar;
  otraAlimentacion.required = especificar;
}

formularioSolicitud.elements.alimentacion.addEventListener("change", actualizarAlimentacion);
opcionOtros.addEventListener("change", actualizarAlimentacion);
actualizarHistorial();
actualizarCondicion();
actualizarAlimentacion();


function mostrarPaso(indice, enfocar = true) {
  pasoActual = indice;
  pasosSolicitud.forEach((paso, posicion) => { paso.hidden = posicion !== indice; });
  avancePasos.forEach((paso, posicion) => {
    paso.classList.toggle("paso-listo", posicion < indice);
    if (posicion === indice) paso.setAttribute("aria-current", "step");
    else paso.removeAttribute("aria-current");
  });
  const ultimo = indice === pasosSolicitud.length - 1;
  pasoAnterior.hidden = indice === 0;
  pasoSiguiente.hidden = ultimo;
  enviarSolicitud.hidden = !ultimo;
  bloqueGoogleSolicitud.classList.toggle("fuera-de-paso", indice > 0);
  errorSolicitud.textContent = "";
  if (enfocar) {
    pasosSolicitud[indice].querySelector("h2").focus({ preventScroll: true });
    document.querySelector("#pasos-solicitud").scrollIntoView({ block: "start" });
  }
}

function problemaDelPaso(indice) {
  const campos = formularioSolicitud.elements;
  if (indice === 0) {
    if (!campos.nombres.value.trim()) return ["Escribe tu nombre.", campos.nombres];
    if (!campos.correo.checkValidity()) return ["Ingresa un correo válido, como nombre@correo.cl.", campos.correo];
    const nacimiento = nacimientoSolicitud.value.trim();
    const fecha = nacimiento ? convertirNacimiento(nacimiento) : "";
    if (fecha === null) return ["Ingresa una fecha de nacimiento válida en formato DD/MM/AAAA.", nacimientoSolicitud];
    if (fecha > fechaActual()) return ["La fecha de nacimiento no puede ser futura.", nacimientoSolicitud];
    if (campos.peso.value && Number(campos.peso.value.replace(",", ".")) < 0.1) return ["Ingresa un peso válido en kilogramos.", campos.peso];
    if (campos.estatura.value && Number(campos.estatura.value) < 1) return ["Ingresa una estatura válida en centímetros.", campos.estatura];
  }
  if (indice === 1 && !campos.objetivos.value.trim()) return ["Cuéntanos tu objetivo principal.", campos.objetivos];
  if (indice === 2) {
    if (campos.condicionMedica.value === "Sí" && !campos.limitaciones.value.trim()) {
      return ["Especifica la condición, lesión o dolor.", campos.limitaciones];
    }
    if (campos.alimentacion.value === "Sí") {
      if (!grupoAlimentacion.querySelector("input:checked")) {
        return ["Marca al menos una preferencia o restricción alimentaria.", grupoAlimentacion.querySelector("input")];
      }
      if (opcionOtros.checked && !otraAlimentacion.value.trim()) {
        return ["Especifica la preferencia o restricción que marcaste en Otros.", otraAlimentacion];
      }
    }
    if (!campos.privacidad.checked) return ["Para enviar tu solicitud, acepta el uso de tus respuestas.", campos.privacidad];
  }
  // El navegador completa la revisión de formato, por ejemplo la del correo.
  const invalido = [...pasosSolicitud[indice].querySelectorAll("input, select, textarea")].find((campo) => !campo.checkValidity());
  return invalido ? [invalido.title || invalido.validationMessage, invalido] : null;
}

function pasoValido(indice) {
  const problema = problemaDelPaso(indice);
  for (const campo of formularioSolicitud.querySelectorAll("[aria-invalid]")) campo.removeAttribute("aria-invalid");
  if (!problema) {
    errorSolicitud.textContent = "";
    return true;
  }
  if (indice !== pasoActual) mostrarPaso(indice, false);
  const [mensaje, campo] = problema;
  errorSolicitud.textContent = mensaje;
  campo.setAttribute("aria-invalid", "true");
  campo.focus();
  return false;
}

pasoSiguiente.addEventListener("click", () => {
  if (pasoValido(pasoActual)) mostrarPaso(pasoActual + 1);
});
formularioSolicitud.addEventListener("input", (evento) => {
  if (!evento.target.hasAttribute("aria-invalid")) return;
  evento.target.removeAttribute("aria-invalid");
  errorSolicitud.textContent = "";
});
pasoAnterior.addEventListener("click", () => mostrarPaso(pasoActual - 1));

function completarCampoVacio(campo, valor) {
  if (valor && !formularioSolicitud.elements[campo].value) formularioSolicitud.elements[campo].value = valor;
}

function usarCuentaEnSolicitud(usuario) {
  bloqueGoogleSolicitud.hidden = true;
  const cabecera = document.querySelector("#enlace-cabecera");
  cabecera.href = "mis-rutinas.html";
  cabecera.textContent = "Mi cuenta";
  if (perfilClienteCompleto(usuario)) {
    document.querySelector("#solicitud-recibida").hidden = false;
    for (const nodo of [formularioSolicitud, document.querySelector("#pasos-solicitud"), document.querySelector("#ayuda-solicitud")]) nodo.hidden = true;
    return;
  }
  usuarioSolicitud = usuario;
  document.querySelector("#titulo-solicitud").textContent = "Completa tu perfil";
  document.querySelector("#ayuda-solicitud").textContent = "Tu cuenta ya está creada. Completa estos tres pasos para que Marianita prepare tu rutina.";
  document.querySelector("#completar-despues").hidden = false;
  enviarSolicitud.textContent = "Enviar y terminar";
  const { correo } = formularioSolicitud.elements;
  correo.value = usuario.email;
  correo.readOnly = true;
  let google = {};
  try {
    google = JSON.parse(sessionStorage.getItem(claveNombreGoogle) ?? "{}");
  } catch {
    // Se usa el nombre guardado en la cuenta.
  }
  const datos = usuario.user_metadata ?? {};
  completarCampoVacio("nombres", google.nombres || nombreClienteCuenta(usuario));
  const [paterno, ...materno] = (google.apellidos ?? "").split(" ");
  completarCampoVacio("paterno", paterno);
  completarCampoVacio("materno", materno.join(" "));
  completarCampoVacio("telefono", datos.telefono?.replace(/^\+56\s*/, ""));
  completarCampoVacio("nacimiento", datos.nacimiento?.split("-").reverse().join("/"));
}

async function prepararCuentaSolicitud() {
  if (haySesionClienteGuardada()) {
    try {
      const servicio = await obtenerSupabaseRutinas("cliente");
      const { data } = await servicio.auth.getUser();
      if (data.user) {
        usarCuentaEnSolicitud(data.user);
        return;
      }
    } catch {
      // Sin sesión disponible, el formulario funciona como solicitud nueva.
    }
  }
  mostrarAccesoGoogle(bloqueGoogleSolicitud, (usuario) => {
    if (perfilClienteCompleto(usuario)) location.assign("mis-rutinas.html");
    else usarCuentaEnSolicitud(usuario);
  }, (mensaje) => { errorSolicitud.textContent = mensaje; });
}

mostrarPaso(0, false);
prepararCuentaSolicitud();

formularioSolicitud.addEventListener("submit", async (evento) => {
  evento.preventDefault();
  if (enviarSolicitud.disabled) return;
  if (pasoActual < pasosSolicitud.length - 1) {
    pasoSiguiente.click();
    return;
  }
  if (!pasosSolicitud.every((_, indice) => pasoValido(indice))) return;
  const datos = new FormData(formularioSolicitud);
  const respuestas = Object.fromEntries([...datos].map(([campo, valor]) => [campo, valor.trim()]));
  delete respuestas.preferenciasAlimentarias;
  delete respuestas.otraAlimentacion;
  delete respuestas.privacidad;
  const { nombres, paterno, materno, nacimiento, peso, estatura, correo, telefono, objetivos, ...solicitud } = respuestas;
  const fechaNacimiento = nacimiento ? convertirNacimiento(nacimiento) : "";
  const pesoNormalizado = peso.replace(",", ".");
  if (solicitud.alimentacion === "Sí") {
    const preferencias = datos.getAll("preferenciasAlimentarias");
    const otra = (datos.get("otraAlimentacion") ?? "").trim();
    solicitud.detalleAlimentacion = preferencias.map((valor) => valor === "Otros" ? `Otros: ${otra}` : valor).join("\n");
  }
  const ficha = {
      nombres: normalizarNombre(nombres),
      paterno: normalizarNombre(paterno),
      materno: normalizarNombre(materno),
      nacimiento: fechaNacimiento,
      peso: pesoNormalizado,
      estatura,
      correo: (usuarioSolicitud?.email ?? correo).toLowerCase(),
      telefono: telefono ? `+56 ${telefono.replace(/\s+/g, " ")}` : "",
      objetivos,
      solicitud,
      privacidadAceptada: fechaActual(),
  };
  enviarSolicitud.disabled = pasoAnterior.disabled = true;
  activarCuentaSolicitud.hidden = true;
  estadoSolicitud.textContent = "Enviando solicitud…";
  try {
    const contenido = JSON.stringify(ficha);
    if (envioPendiente?.contenido !== contenido) envioPendiente = { id: crypto.randomUUID(), contenido };
    const servicio = await obtenerSupabaseRutinas("cliente");
    const { error } = await servicio.from("solicitudes_rutina").insert({ id: envioPendiente.id, ficha });
    if (error && error.code !== "23505") throw error;
    if (usuarioSolicitud) {
      const perfil = await servicio.auth.updateUser({ data: {
        nombres: ficha.nombres, telefono: ficha.telefono, nacimiento: ficha.nacimiento, perfil_completo: true,
      } });
      if (perfil.error) throw perfil.error;
      location.assign("mis-rutinas.html");
      return;
    }
  } catch {
    estadoSolicitud.textContent = "No se pudo enviar la solicitud. Tus respuestas siguen en el formulario. Inténtalo otra vez.";
    estadoSolicitud.focus();
    return;
  } finally {
    enviarSolicitud.disabled = pasoAnterior.disabled = false;
  }
  envioPendiente = undefined;
  formularioSolicitud.reset();
  mostrarPaso(0, false);
  actualizarHistorial();
  actualizarCondicion();
  actualizarAlimentacion();
  estadoSolicitud.textContent = "Solicitud enviada con éxito.";
  try {
    sessionStorage.setItem("marianitas_fitness.correo-solicitud", ficha.correo);
    sessionStorage.setItem("marianitas_fitness.perfil-solicitud", JSON.stringify({
      correo: ficha.correo, nombres: ficha.nombres, telefono: ficha.telefono, nacimiento: ficha.nacimiento,
    }));
    sessionStorage.removeItem("marianitas_fitness.codigo-solicitud");
    const servicio = await obtenerSupabaseRutinas("cliente");
    await enviarCodigoPrimerIngreso(servicio, ficha.correo, ficha);
    sessionStorage.setItem("marianitas_fitness.codigo-solicitud", ficha.correo);
    location.assign("acceso.html?crear=1");
    return;
  } catch {
    estadoSolicitud.textContent = "Solicitud enviada. Continúa para solicitar el código o ingresar con tu cuenta.";
  }
  activarCuentaSolicitud.hidden = false;
  estadoSolicitud.focus();
});
