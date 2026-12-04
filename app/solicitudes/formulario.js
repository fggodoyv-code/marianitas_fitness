const formularioSolicitud = document.querySelector("#formulario-solicitud");
const estadoSolicitud = document.querySelector("#estado-solicitud");
const activarCuentaSolicitud = document.querySelector("#activar-cuenta-solicitud");
const nacimientoSolicitud = formularioSolicitud.elements.nacimiento;
const telefonoSolicitud = formularioSolicitud.elements.telefono;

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

formularioSolicitud.addEventListener("submit", (evento) => {
  evento.preventDefault();
  const datos = new FormData(formularioSolicitud);
  const respuestas = Object.fromEntries([...datos].map(([campo, valor]) => [campo, valor.trim()]));
  delete respuestas.preferenciasAlimentarias;
  delete respuestas.otraAlimentacion;
  const { nombres, paterno, materno, nacimiento, peso, estatura, correo, telefono, objetivos, ...solicitud } = respuestas;
  if (!nombres || !objetivos) {
    estadoSolicitud.textContent = "Completa tu nombre y tu objetivo principal.";
    estadoSolicitud.focus();
    return;
  }
  const fechaNacimiento = nacimiento ? convertirNacimiento(nacimiento) : "";
  if (fechaNacimiento === null) {
    estadoSolicitud.textContent = "Ingresa una fecha de nacimiento válida en formato DD/MM/AAAA.";
    nacimientoSolicitud.focus();
    return;
  }
  if (fechaNacimiento > fechaActual()) {
    estadoSolicitud.textContent = "La fecha de nacimiento no puede ser futura.";
    nacimientoSolicitud.focus();
    return;
  }
  const pesoNormalizado = peso.replace(",", ".");
  if (peso && Number(pesoNormalizado) < 0.1) {
    estadoSolicitud.textContent = "Ingresa un peso válido en kilogramos.";
    formularioSolicitud.elements.peso.focus();
    return;
  }
  if (estatura && Number(estatura) < 1) {
    estadoSolicitud.textContent = "Ingresa una estatura válida en centímetros.";
    formularioSolicitud.elements.estatura.focus();
    return;
  }
  if (solicitud.condicionMedica === "Sí" && !solicitud.limitaciones) {
    estadoSolicitud.textContent = "Especifica la condición, lesión o dolor.";
    formularioSolicitud.elements.limitaciones.focus();
    return;
  }
  if (solicitud.alimentacion === "Sí") {
    const preferencias = datos.getAll("preferenciasAlimentarias");
    const otra = (datos.get("otraAlimentacion") ?? "").trim();
    if (!preferencias.length) {
      estadoSolicitud.textContent = "Marca al menos una preferencia o restricción alimentaria.";
      grupoAlimentacion.querySelector("input").focus();
      return;
    }
    if (preferencias.includes("Otros") && !otra) {
      estadoSolicitud.textContent = "Especifica la preferencia o restricción que marcaste en Otros.";
      otraAlimentacion.focus();
      return;
    }
    solicitud.detalleAlimentacion = preferencias.map((valor) => valor === "Otros" ? `Otros: ${otra}` : valor).join("\n");
  }
  try {
    const clientes = leerClientes();
    clientes.push({
      nombres: normalizarNombre(nombres),
      paterno: normalizarNombre(paterno),
      materno: normalizarNombre(materno),
      nacimiento: fechaNacimiento,
      peso: pesoNormalizado,
      estatura,
      correo,
      telefono: telefono ? `+56 ${telefono.replace(/\s+/g, " ")}` : "",
      objetivos,
      solicitud,
    });
    escribirClientes(clientes);
  } catch {
    estadoSolicitud.textContent = "No se pudo guardar la solicitud. Tus respuestas siguen en el formulario.";
    estadoSolicitud.focus();
    return;
  }
  formularioSolicitud.reset();
  actualizarHistorial();
  actualizarCondicion();
  actualizarAlimentacion();
  estadoSolicitud.textContent = "Solicitud enviada con éxito.";
  try {
    sessionStorage.setItem("marianitas_fitness.correo-solicitud", correo.trim().toLowerCase());
  } catch {
    // El cliente puede escribir su correo manualmente en la pantalla de acceso.
  }
  activarCuentaSolicitud.hidden = false;
  estadoSolicitud.focus();
});
