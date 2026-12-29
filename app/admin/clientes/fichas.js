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
let revisionChatsFichas = 0;

async function revisarChatsEnFichas() {
  const servicio = administradorRutinas;
  const revision = ++revisionChatsFichas;
  if (!servicio || !filasClientes.querySelector("[data-correo-chat]")) return;
  try {
    const { data, error } = await servicio.rpc("correos_con_chat_pendiente");
    if (error || servicio !== administradorRutinas || revision !== revisionChatsFichas) return;
    const pendientes = new Set(data);
    for (const boton of filasClientes.querySelectorAll("[data-correo-chat]")) {
      const porContestar = pendientes.has(boton.dataset.correoChat);
      boton.classList.toggle("chat-pendiente", porContestar);
      boton.title = porContestar ? "Abrir chat pendiente de contestar" : "Abrir chat";
      const etiqueta = `Chat con ${boton.dataset.nombreChat}`;
      boton.setAttribute("aria-label", porContestar ? `${etiqueta}, pendiente de contestar` : etiqueta);
    }
  } catch {
    // Las fichas siguen disponibles mientras se recupera la conexión.
  }
}
function revisarChatsEnVistaClientes() {
  if (location.hash === "#clientes" && !document.hidden) revisarChatsEnFichas();
}
window.addEventListener("focus", revisarChatsEnVistaClientes);
window.addEventListener("hashchange", revisarChatsEnVistaClientes);
document.querySelector('.lateral nav a[href="#clientes"]').addEventListener("click", revisarChatsEnVistaClientes);
setInterval(revisarChatsEnVistaClientes, 30_000);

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
  const conHistorial = rutinasDeCliente(cliente).some((rutina) => rutina.numeroRutina);
  const aviso = conHistorial ? "\n\nTambién se borrarán sus rutinas publicadas y todos los entrenamientos que registró. No se puede deshacer." : "";
  if (!window.confirm(`¿Borrar la ficha de ${nombre} y sus respuestas guardadas?${aviso}`)) return;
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
    if (cliente.idsSolicitudes?.length) {
      const { error } = await administradorRutinas.from("solicitudes_rutina").delete().in("id", cliente.idsSolicitudes);
      if (error) throw new Error("No se pudo borrar la solicitud en Supabase.");
      registros = leerClientes();
      if (JSON.stringify(registros[indice]) !== JSON.stringify(cliente)) {
        cargarClientes();
        estadoClientes.textContent = "La ficha cambió durante el borrado. Revísala antes de volver a intentarlo.";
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

const buscarCliente = document.querySelector("#buscar-cliente");
const filtrosClientes = document.querySelector("#filtros-clientes");
let filtroClientes = "todas";

const pruebasFiltroClientes = {
  todas: () => true,
  vigente: (cliente, hoy) => rutinaPrincipal(rutinasDeCliente(cliente), hoy)?.situacion.clave === "vigente",
  "sin-rutina": necesitaRutina,
  pronto: (cliente, hoy) => {
    const situacion = rutinaPrincipal(rutinasDeCliente(cliente), hoy)?.situacion;
    return situacion?.clave === "vigente" && situacion.restantes < 14;
  },
};

function filtrarClientes(filtro) {
  filtroClientes = filtro;
  mostrarClientes();
}

function celdaTexto(fila, titulo) {
  const celda = fila.insertCell();
  celda.dataset.titulo = titulo;
  return celda;
}

function lineaDetalle(texto) {
  const linea = document.createElement("span");
  linea.className = "detalle-fila";
  linea.textContent = texto;
  return linea;
}

function mostrarClientes() {
  actualizarResumenClientes(clientes);
  const hoy = fechaActual();
  const hoyEnChile = fechaActualEnChile();
  const busqueda = normalizarNombreEjercicio(buscarCliente.value);
  filasClientes.replaceChildren();
  clientesVacio.hidden = clientes.length > 0;
  document.querySelector("#controles-clientes").hidden = clientes.length === 0;
  for (const boton of filtrosClientes.querySelectorAll("button")) {
    const total = clientes.filter((cliente) => pruebasFiltroClientes[boton.dataset.filtro](cliente, hoyEnChile)).length;
    boton.setAttribute("aria-pressed", String(boton.dataset.filtro === filtroClientes));
    boton.querySelector("span").textContent = total;
  }

  clientes.forEach((cliente, indice) => {
    const nombre = nombreCompleto(cliente);
    const correoCuenta = valorFicha(cliente, "correo")?.trim();
    if (!pruebasFiltroClientes[filtroClientes](cliente, hoyEnChile) ||
        !normalizarNombreEjercicio(`${nombre} ${correoCuenta ?? ""}`).includes(busqueda)) return;
    const fila = filasClientes.insertRow();
    fila.dataset.indice = indice;

    const persona = celdaTexto(fila, "Marianita");
    const ver = botonCliente(nombre, `Abrir la ficha de ${nombre}`, () => abrirFicha(indice));
    ver.classList.add("nombre-fila");
    const edad = edadCliente(cliente, hoy);
    persona.append(ver, lineaDetalle([edad && `${edad} años`, correoCuenta || "Sin correo"].filter(Boolean).join(", ")));

    const entrena = celdaTexto(fila, "Entrena");
    const veces = cliente.sesiones || cliente.solicitud?.frecuencia;
    const tiempo = cliente.horas ? `${cliente.horas} h` : cliente.solicitud?.duracion;
    entrena.append(veces ? `${veces} por semana` : "Sin definir");
    if (tiempo) entrena.append(lineaDetalle(`${tiempo} por día`));
    const objetivos = botonCliente(cliente.objetivos ? "Ver objetivo" : "Escribir objetivo", `Objetivos específicos de ${nombre}`, () => {
      indiceCliente = indice;
      clienteEnEdicion = cliente;
      errorObjetivos.textContent = "";
      document.querySelector("#nombre-objetivos").textContent = nombre;
      formularioObjetivos.elements.objetivos.value = cliente.objetivos ?? "";
      mostrarRespuestasSolicitud(cliente.solicitud);
      objetivosCliente.showModal();
    });
    objetivos.dataset.foco = "objetivos";
    entrena.append(objetivos);

    const rutinas = rutinasDeCliente(cliente);
    const principal = rutinaPrincipal(rutinas, hoyEnChile);
    const plan = celdaTexto(fila, "Rutina");
    plan.className = "columna-rutina";
    if (principal) {
      const { rutina, situacion } = principal;
      const titulo = document.createElement("strong");
      titulo.textContent = rutina.titulo || "Rutina semanal";
      plan.append(titulo);
      if (situacion.clave === "vigente") plan.append(lineaDetalle(`Semana ${situacion.semana} de ${rutina.semanas}`), barraAvanceRutina(situacion));
      plan.append(etiquetaSituacion(situacion));
    } else {
      plan.append(lineaDetalle("Todavía no tiene rutinas"));
    }

    const acciones = document.createElement("div");
    acciones.className = "acciones-ficha";
    const gestionar = botonCliente(rutinas.length ? `Rutinas (${rutinas.length})` : "Crear rutina", `Rutinas de ${nombre}`, () => {
      abrirGestionRutinas(cliente, indice);
      if (!rutinas.length) editarPlanRutina(0);
    });
    gestionar.className = "sesion";
    acciones.append(gestionar);
    if (correoCuenta) {
      const chat = botonCliente("💬", `Chat con ${nombre}`, () => abrirChatConCliente(correoCuenta, nombre));
      chat.className = "icono-ficha";
      chat.title = "Abrir chat";
      chat.dataset.correoChat = correoCuenta.toLowerCase();
      chat.dataset.nombreChat = nombre;
      chat.setAttribute("aria-haspopup", "dialog");
      acciones.append(chat);
    }
    for (const [simbolo, titulo, clase, accion, foco] of [
      ["✉", "Mandar mail", "icono-ficha", () => abrirCorreoRutina(cliente)],
      ["✎", "Editar ficha", "icono-ficha", () => abrirFicha(indice), "ficha"],
      ["🗑︎", "Borrar cliente", "icono-ficha icono-borrar", () => borrarCliente(cliente, indice)],
    ]) {
      const boton = botonCliente(simbolo, `${titulo}: ${nombre}`, accion);
      boton.className = clase;
      boton.title = titulo;
      if (foco) boton.dataset.foco = foco;
      acciones.append(boton);
    }
    celdaTexto(fila, "Acciones").append(acciones);
  });
  const visibles = filasClientes.rows.length;
  tablaClientes.hidden = visibles === 0;
  document.querySelector("#clientes-sin-resultados").hidden = visibles > 0 || clientes.length === 0;
  revisarChatsEnFichas();
}

function abrirChatConCliente(correo, nombreCliente) {
  abrirChatEntrenadora(administradorRutinas, { correo, nombreCliente, esEntrenadora: true, alEnviar: revisarChatsEnFichas });
}

buscarCliente.addEventListener("input", mostrarClientes);
for (const boton of filtrosClientes.querySelectorAll("button")) {
  boton.addEventListener("click", () => filtrarClientes(boton.dataset.filtro));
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

function guardarCliente(datos, dialogo, error, mensaje, foco) {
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
  if (foco) filasClientes.querySelector(`[data-indice="${indice}"] [data-foco="${foco}"]`)?.focus();
  return clientes[indice];
}

document.querySelector("#nuevo-cliente").addEventListener("click", () => abrirFicha());
for (const boton of document.querySelectorAll("#clientes [data-cerrar]")) {
  const dialogo = boton.closest("dialog");
  boton.addEventListener("click", () => {
    if (dialogo !== dialogoRutinaSemanal || descartarCambiosRutina()) dialogo.close();
  });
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
  guardarCliente(datos, fichaCliente, errorFicha, "Ficha guardada.", "ficha");
});

formularioObjetivos.addEventListener("submit", (evento) => {
  evento.preventDefault();
  const objetivos = formularioObjetivos.elements.objetivos.value.trim();
  guardarCliente({ objetivos }, objetivosCliente, errorObjetivos, "Objetivos guardados.", "objetivos");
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

const botonSolicitudes = document.querySelector("#actualizar-solicitudes");

async function cargarSolicitudes() {
  if (!administradorRutinas || botonSolicitudes.disabled) return;
  botonSolicitudes.disabled = true;
  const solicitudes = [];
  try {
    const pagina = 200;
    for (let inicio = 0; ; inicio += pagina) {
      const { data, error } = await administradorRutinas.from("solicitudes_rutina")
        .select("id,ficha").order("creada").order("id").range(inicio, inicio + pagina - 1);
      if (error) throw error;
      solicitudes.push(...data);
      if (data.length < pagina) break;
    }
    const registros = leerClientes();
    const recibidas = new Set(registros.flatMap((cliente) => cliente.idsSolicitudes ?? []));
    let cantidad = 0;
    for (const { id, ficha } of solicitudes) {
      if (recibidas.has(id)) continue;
      const datos = {};
      for (const campo of [...camposCliente, "objetivos"]) {
        if (typeof ficha[campo] === "string") datos[campo] = ficha[campo];
      }
      datos.solicitud = {};
      for (const campo of [...Object.keys(etiquetasSolicitud), "frecuencia", "duracion"]) {
        if (typeof ficha.solicitud?.[campo] === "string") datos.solicitud[campo] = ficha.solicitud[campo];
      }
      const correo = datos.correo.trim().toLowerCase();
      const indice = registros.findIndex((cliente) => valorFicha(cliente, "correo")?.trim().toLowerCase() === correo);
      const anterior = registros[indice];
      for (const campo of [...camposCliente, "objetivos"]) {
        if (anterior?.[campo]) datos[campo] = anterior[campo];
      }
      datos.solicitud = { ...datos.solicitud, ...anterior?.solicitud };
      registros[indice < 0 ? registros.length : indice] = {
        ...anterior, ...datos, correo, idsSolicitudes: [...(anterior?.idsSolicitudes ?? []), id],
      };
      cantidad += 1;
    }
    if (cantidad) {
      filtroClientes = "todas";
      escribirClientes(registros);
      clientes = registros;
      mostrarClientes();
    }
    estadoClientes.textContent = cantidad ? `Solicitudes recibidas: ${cantidad}.` : "No hay solicitudes nuevas.";
  } catch {
    estadoClientes.textContent = "No se pudieron cargar las solicitudes. Revisa la conexión y la configuración de Supabase.";
  } finally {
    botonSolicitudes.disabled = false;
  }
}

botonSolicitudes.addEventListener("click", cargarSolicitudes);
