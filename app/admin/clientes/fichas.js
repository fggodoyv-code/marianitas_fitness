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
    const publicadas = rutinasDeCliente(cliente).filter((rutina) => rutina.numeroRutina);
    if (publicadas.length) {
      await retirarSemanaRutina(publicadas);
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
    estadoClientes.textContent = error.message || "No se pudo borrar la ficha en este navegador.";
    return;
  }
  mostrarClientes();
  estadoClientes.textContent = "Cliente borrado.";
  document.querySelector("#nuevo-cliente").focus();
}

function mostrarSeguimientoCliente(celda, rutinas, hoy) {
  const fechas = rutinas.filter(hayEjerciciosEnRutina)
    .map((rutina) => calcularFinRutina(rutina.inicio, rutina.semanas))
    .filter(Boolean)
    .sort((a, b) => a - b);
  if (!fechas.length) {
    celda.textContent = "—";
    return;
  }
  const fin = fechas.find((fecha) => fecha >= hoy) ?? fechas.at(-1);
  const dias = (fin - hoy) / 86_400_000;
  const color = dias >= 14 ? "verde" : dias >= 2 ? "amarillo" : "rojo";
  const luz = document.createElement("span");
  luz.className = `luz-seguimiento luz-seguimiento-${color}`;
  luz.title = dias < 0 ? "Rutina terminada" : dias === 0 ? "Termina hoy" : dias === 1 ? "Termina mañana" : `Quedan ${dias} días`;
  luz.setAttribute("role", "img");
  luz.setAttribute("aria-label", luz.title);
  celda.append(luz);
}

function mostrarClientes() {
  actualizarResumenClientes(clientes);
  const hoy = fechaActual();
  const hoyEnChile = fechaActualEnChile();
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
    const rutinas = rutinasDeCliente(cliente);
    const abrirRutinas = () => abrirGestionRutinas(cliente, indice);
    fila.insertCell().append(botonCliente("Gestionar rutinas", `Rutinas de ${nombre}`, abrirRutinas));
    const vistaPrevia = fila.insertCell();
    if (rutinas.some(hayEjerciciosEnRutina)) {
      vistaPrevia.append(botonCliente("Ver rutinas", `Ver rutinas de ${nombre}`, abrirRutinas));
    } else {
      vistaPrevia.textContent = "—";
    }
    mostrarSeguimientoCliente(fila.insertCell(), rutinas, hoyEnChile);
    const editar = botonCliente("✎", `Editar información de ${nombre}`, () => abrirFicha(indice));
    editar.className = "icono-ficha";
    editar.title = "Editar información";
    const borrar = botonCliente("🗑︎", `Borrar cliente ${nombre}`, () => borrarCliente(cliente, indice));
    borrar.className = "icono-ficha icono-borrar";
    borrar.title = "Borrar cliente";
    const acciones = document.createElement("div");
    acciones.className = "acciones-ficha";
    const correo = botonCliente("✉", `Compartir rutina de ${nombre}`, () => {
      abrirRutinas();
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
  if (columna !== undefined) filasClientes.rows[indice].cells[columna].querySelector("button").focus();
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
  const publicadas = clienteEnEdicion ? rutinasDeCliente(clienteEnEdicion).filter((rutina) => rutina.numeroRutina) : [];
  if (publicadas.length &&
      datos.correo.toLowerCase() !== valorFicha(clienteEnEdicion, "correo")?.toLowerCase()) {
    if (!datos.correo) {
      errorFicha.textContent = "Una rutina publicada necesita un correo de acceso.";
      return;
    }
    const boton = formularioCliente.querySelector('button[type="submit"]');
    boton.disabled = true;
    try {
      await cambiarAccesoRutina(publicadas, datos.correo.toLowerCase());
    } catch (error) {
      errorFicha.textContent = error.message;
      return;
    } finally {
      boton.disabled = false;
    }
  }
  guardarCliente(datos, fichaCliente, errorFicha, "Ficha guardada.", camposCliente.length + 4);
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
