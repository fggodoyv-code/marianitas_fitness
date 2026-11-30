const camposCliente = ["nombres", "paterno", "materno", "nacimiento", "estatura", "peso", "sesiones", "horas", "correo", "telefono"];
const etiquetasSolicitud = {
  experiencia: "Experiencia previa",
  historial: "Disciplina y tiempo de práctica",
  condicionMedica: "¿Indicó una condición médica, lesión o dolor?",
  limitaciones: "Detalle de la condición, lesión o dolor",
  alimentacion: "Preferencias o restricciones alimentarias",
  detalleAlimentacion: "Detalle de alimentación",
  gustos: "Actividades que disfruta",
  evitar: "Actividades que prefiere evitar",
};
const fichaCliente = document.querySelector("#ficha-cliente");
const objetivosCliente = document.querySelector("#objetivos-cliente");
const formularioCliente = document.querySelector("#formulario-cliente");
const formularioObjetivos = document.querySelector("#formulario-objetivos");
const filasClientes = document.querySelector("#filas-clientes");
const tablaClientes = document.querySelector("#tabla-clientes");
const clientesVacio = document.querySelector("#clientes-vacio");
const estadoClientes = document.querySelector("#estado-clientes");
const errorFicha = document.querySelector("#error-ficha");
const errorObjetivos = document.querySelector("#error-objetivos");
let clientes = [];
let indiceCliente = null;
let clienteEnEdicion = null;

function nombreCompleto(cliente) {
  return [cliente.nombres, cliente.paterno, cliente.materno].filter(Boolean).join(" ");
}

function valorFicha(cliente, campo) {
  if (campo === "correo") return cliente?.correo ?? cliente?.solicitud?.correo;
  return cliente?.[campo];
}
function edadCliente(cliente, hoy) {
  if (!cliente.nacimiento) return cliente.edad ?? "";
  const diferencia = Number(hoy.slice(0, 4)) - Number(cliente.nacimiento.slice(0, 4));
  return diferencia - Number(hoy.slice(5) < cliente.nacimiento.slice(5));
}

function botonCliente(texto, etiqueta, alPulsar) {
  const boton = document.createElement("button");
  boton.type = "button";
  boton.className = "enlace-ficha";
  boton.textContent = texto;
  boton.setAttribute("aria-label", etiqueta);
  boton.addEventListener("click", alPulsar);
  return boton;
}

async function borrarCliente(cliente, indice) {
  const nombre = nombreCompleto(cliente);
  if (!window.confirm(`¿Borrar la ficha de ${nombre} y sus respuestas guardadas?`)) return;
  try {
    let registros = leerClientes();
    if (JSON.stringify(registros[indice]) !== JSON.stringify(cliente)) {
      cargarClientes();
      estadoClientes.textContent = "La tabla cambió. Revisa la ficha antes de intentar borrarla otra vez.";
      return;
    }
    if (cliente.numeroRutina) {
      await retirarSemanaRutina(cliente);
      registros = leerClientes();
      if (JSON.stringify(registros[indice]) !== JSON.stringify(cliente)) {
        cargarClientes();
        estadoClientes.textContent = "Se retiró la rutina en línea. La ficha cambió y sigue guardada localmente.";
        return;
      }
    }
    registros.splice(indice, 1);
    escribirClientes(registros);
    clientes = registros;
  } catch (error) {
    estadoClientes.textContent = cliente.numeroRutina ? error.message : "No se pudo borrar la ficha en este navegador.";
    return;
  }
  mostrarClientes();
  estadoClientes.textContent = "Cliente borrado.";
  document.querySelector("#nuevo-cliente").focus();
}

const publicacionesClientes = new Set();
async function publicarClienteEnLinea(cliente, indice) {
  const correo = valorFicha(cliente, "correo")?.trim().toLowerCase();
  if (!correo || !correo.includes("@")) {
    estadoClientes.textContent = "Agrega un correo válido a la ficha para publicar su rutina.";
    return;
  }
  const registros = leerClientes();
  if (JSON.stringify(registros[indice]) !== JSON.stringify(cliente)) {
    cargarClientes();
    estadoClientes.textContent = "La ficha cambió. Vuelve a publicar desde la tabla.";
    return;
  }
  if (!cliente.idRutina) {
    cliente = { ...cliente, idRutina: crypto.randomUUID() };
    registros[indice] = cliente;
    escribirClientes(registros);
    clientes = registros;
    mostrarClientes();
  }
  if (publicacionesClientes.has(cliente.idRutina)) return;
  publicacionesClientes.add(cliente.idRutina);
  estadoClientes.textContent = "Publicando rutina privada…";
  try {
    const numero = await publicarSemanaRutina({ ...cliente, correo });
    const actuales = leerClientes();
    const vigente = actuales.find((ficha) => ficha.idRutina === cliente.idRutina);
    if (!vigente) {
      await retirarSemanaRutina(cliente);
      return;
    }
    vigente.numeroRutina = numero;
    if (JSON.stringify(vigente.rutinaSemanal) === JSON.stringify(cliente.rutinaSemanal) &&
      valorFicha(vigente, "correo")?.trim().toLowerCase() === correo) {
      vigente.enlaceRutina = enlaceRutinaEnLinea(numero);
    } else {
      vigente.enlaceRutina = "";
    }
    escribirClientes(actuales);
    clientes = actuales;
    mostrarClientes();
    estadoClientes.textContent = vigente.enlaceRutina
      ? `Rutina publicada con el número ${numero}.`
      : "La ficha cambió mientras se publicaba. Pulsa Publicar rutina para aplicar la última versión.";
  } catch (error) {
    estadoClientes.textContent = error.message;
  } finally {
    publicacionesClientes.delete(cliente.idRutina);
  }
}

function verRutinaComoCliente(cliente, indice) {
  try {
    const registros = leerClientes();
    const actual = registros[indice];
    if (JSON.stringify(actual) !== JSON.stringify(cliente)) {
      cargarClientes();
      estadoClientes.textContent = "La ficha cambió. Vuelve a abrir la vista previa desde la tabla.";
      return;
    }
    if (!actual.idRutina) {
      actual.idRutina = crypto.randomUUID();
      escribirClientes(registros);
    }
    const url = new URL("rutina-cliente.html", location.href);
    url.searchParams.set("rutina", actual.idRutina);
    location.assign(url.href);
  } catch {
    estadoClientes.textContent = "No se pudo abrir la vista previa de la rutina.";
  }
}

function mostrarClientes() {
  actualizarResumenClientes(clientes);
  const hoy = fechaActual();
  filasClientes.replaceChildren();
  tablaClientes.hidden = clientes.length === 0;
  clientesVacio.hidden = clientes.length > 0;

  clientes.forEach((cliente, indice) => {
    const fila = filasClientes.insertRow();
    const nombre = nombreCompleto(cliente);
    fila.insertCell().textContent = cliente.nombres;
    for (const campo of camposCliente.slice(1)) {
      let valor = valorFicha(cliente, campo);
      if (campo === "nacimiento") valor = edadCliente(cliente, hoy);
      if (campo === "sesiones") valor = valor || cliente.solicitud?.frecuencia;
      if (campo === "horas") valor = valor ? `${valor} h` : cliente.solicitud?.duracion;
      const celda = fila.insertCell();
      if (campo === "telefono") celda.className = "columna-telefono";
      if (campo === "correo") celda.className = "columna-correo";
      celda.textContent = valor === "" || valor == null ? "—" : valor;
    }
    const textoObjetivos = cliente.objetivos ? "Ver o editar" : "Escribir";
    fila.insertCell().append(botonCliente(textoObjetivos, `Objetivos específicos de ${nombre}`, () => {
      indiceCliente = indice;
      clienteEnEdicion = cliente;
      errorObjetivos.textContent = "";
      document.querySelector("#nombre-objetivos").textContent = nombre;
      formularioObjetivos.elements.objetivos.value = cliente.objetivos ?? "";
      mostrarRespuestasSolicitud(cliente.solicitud);
      objetivosCliente.showModal();
    }));
    const celdaRutina = fila.insertCell();
    celdaRutina.append(botonCliente("Abrir rutina", `Rutina de ${nombre}`, () => {
      indiceCliente = indice;
      clienteEnEdicion = cliente;
      abrirRutinaSemanal(nombre, cliente.rutinaSemanal, (rutinaSemanal, dialogo, error) => {
        const cambios = cliente.numeroRutina ? { rutinaSemanal, enlaceRutina: "" } : { rutinaSemanal };
        const guardada = guardarCliente(cambios, dialogo, error, "Rutina semanal guardada.", camposCliente.length + 1);
        if (guardada && administradorRutinas && (guardada.numeroRutina || Object.values(rutinaSemanal).some((dia) => dia.length))) {
          publicarClienteEnLinea(guardada, indice);
        }
      });
    }));
    if (cliente.rutinaSemanal && (cliente.numeroRutina || Object.values(cliente.rutinaSemanal).some((dia) => dia?.length))) {
      celdaRutina.append(botonCliente("Publicar rutina", `Publicar rutina privada de ${nombre}`, () => {
        if (administradorRutinas) publicarClienteEnLinea(cliente, indice);
        else abrirAccesoAdminRutinas(() => publicarClienteEnLinea(cliente, indice));
      }));
    }
    const celdaVistaPrevia = fila.insertCell();
    if (cliente.rutinaSemanal) {
      celdaVistaPrevia.append(botonCliente("Vista del cliente", `Ver rutina guardada de ${nombre} como cliente`, () => {
        verRutinaComoCliente(cliente, indice);
      }));
    } else {
      celdaVistaPrevia.textContent = "—";
    }
    const editar = botonCliente("✎", `Editar información de ${nombre}`, () => abrirFicha(indice));
    editar.className = "icono-ficha";
    editar.title = "Editar información";
    const borrar = botonCliente("🗑︎", `Borrar cliente ${nombre}`, () => borrarCliente(cliente, indice));
    borrar.className = "icono-ficha icono-borrar";
    borrar.title = "Borrar cliente";
    const acciones = document.createElement("div");
    acciones.className = "acciones-ficha";
    const correo = botonCliente("✉", `Compartir rutina de ${nombre}`, () => {
      abrirCorreoRutina(nombre, valorFicha(cliente, "correo"), cliente.telefono, cliente.rutinaSemanal, cliente.enlaceRutina);
    });
    correo.className = "icono-ficha";
    correo.title = "Compartir por correo o WhatsApp";
    acciones.append(editar, borrar, correo);
    fila.insertCell().append(acciones);
  });
}

function abrirFicha(indice = null) {
  indiceCliente = indice;
  const cliente = clientes[indice];
  clienteEnEdicion = cliente;
  errorFicha.textContent = "";
  formularioCliente.elements.nacimiento.max = fechaActual();
  document.querySelector("#titulo-ficha").textContent = cliente ? "Editar ficha" : "Nueva ficha";
  for (const campo of camposCliente) {
    formularioCliente.elements.namedItem(campo).value = valorFicha(cliente, campo) ?? "";
  }
  formularioCliente.elements.enlaceRutina.value = cliente?.enlaceRutina ?? "";
  fichaCliente.showModal();
}

function mostrarRespuestasSolicitud(solicitud) {
  const detalle = document.querySelector("#detalle-solicitud");
  const respuestas = document.querySelector("#respuestas-solicitud");
  respuestas.replaceChildren();
  for (const [campo, etiqueta] of Object.entries(etiquetasSolicitud)) {
    const valor = solicitud?.[campo];
    if (!valor) continue;
    const termino = document.createElement("dt");
    termino.textContent = etiqueta;
    const descripcion = document.createElement("dd");
    descripcion.textContent = valor;
    respuestas.append(termino, descripcion);
  }
  detalle.hidden = respuestas.childElementCount === 0;
}

function guardarCliente(datos, dialogo, error, mensaje, columna) {
  let indice;
  try {
    const registros = leerClientes();
    if (indiceCliente !== null && JSON.stringify(registros[indiceCliente]) !== JSON.stringify(clienteEnEdicion)) {
      error.textContent = "La ficha cambió en otra pestaña. Cierra esta ventana y vuelve a abrir la ficha.";
      return;
    }
    indice = indiceCliente ?? registros.length;
    registros[indice] = { ...registros[indice], ...datos };
    escribirClientes(registros);
    clientes = registros;
  } catch {
    error.textContent = "No se pudo guardar el cambio en este navegador.";
    return;
  }
  dialogo.close();
  mostrarClientes();
  estadoClientes.textContent = mensaje;
  filasClientes.rows[indice].cells[columna].querySelector("button").focus();
  return clientes[indice];
}

document.querySelector("#nuevo-cliente").addEventListener("click", () => abrirFicha());
for (const boton of document.querySelectorAll("#clientes [data-cerrar]")) {
  boton.addEventListener("click", () => boton.closest("dialog").close());
}

formularioCliente.addEventListener("submit", async (evento) => {
  evento.preventDefault();
  const datos = Object.fromEntries(new FormData(formularioCliente));
  for (const campo of camposCliente) datos[campo] = datos[campo].trim();
  if (!datos.nombres) {
    errorFicha.textContent = "Escribe el nombre del cliente.";
    formularioCliente.elements.nombres.focus();
    return;
  }
  if (datos.nacimiento > fechaActual()) {
    errorFicha.textContent = "La fecha de nacimiento no puede ser futura.";
    formularioCliente.elements.nacimiento.focus();
    return;
  }
  if (datos.nacimiento || clienteEnEdicion?.nacimiento) datos.edad = "";
  const enlaceIngresado = datos.enlaceRutina.trim();
  datos.enlaceRutina = enlacePublicadoRutina(enlaceIngresado);
  if (enlaceIngresado && !datos.enlaceRutina) {
    errorFicha.textContent = "Ingresa un enlace HTTPS publicado. La vista previa local solo abre en este navegador.";
    formularioCliente.elements.enlaceRutina.focus();
    return;
  }
  if (clienteEnEdicion?.numeroRutina &&
      datos.correo.toLowerCase() !== valorFicha(clienteEnEdicion, "correo")?.toLowerCase()) {
    if (!datos.correo) {
      errorFicha.textContent = "Una rutina publicada necesita un correo de acceso.";
      return;
    }
    const boton = formularioCliente.querySelector('button[type="submit"]');
    boton.disabled = true;
    try {
      await cambiarAccesoRutina(clienteEnEdicion, datos.correo.toLowerCase());
    } catch (error) {
      errorFicha.textContent = error.message;
      return;
    } finally {
      boton.disabled = false;
    }
  }
  guardarCliente(datos, fichaCliente, errorFicha, "Ficha guardada.", camposCliente.length + 3);
});

formularioObjetivos.addEventListener("submit", (evento) => {
  evento.preventDefault();
  const objetivos = formularioObjetivos.elements.objetivos.value.trim();
  guardarCliente({ objetivos }, objetivosCliente, errorObjetivos, "Objetivos guardados.", camposCliente.length);
});

function cargarClientes() {
  try {
    clientes = leerClientes();
    mostrarClientes();
    estadoClientes.textContent = "";
  } catch {
    estadoClientes.textContent = "No se pudieron cargar las fichas guardadas.";
  }
}

window.addEventListener("storage", (evento) => {
  if (evento.key === claveClientes) cargarClientes();
});
cargarClientes();
