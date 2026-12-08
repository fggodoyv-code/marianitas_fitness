const contenedorChatEntrenadora = document.querySelector("#chat-entrenadora");
const tituloChatEntrenadora = document.querySelector("#titulo-chat-entrenadora");
const listaChatEntrenadora = document.querySelector("#historial-chat-entrenadora");
const estadoChatEntrenadora = document.querySelector("#estado-chat-entrenadora");
const formularioChatEntrenadora = document.querySelector("#formulario-chat-entrenadora");
const actualizarChatEntrenadora = document.querySelector("#actualizar-chat-entrenadora");
const anterioresChatEntrenadora = document.querySelector("#anteriores-chat-entrenadora");
const archivoChatEntrenadora = document.querySelector("#archivo-chat-entrenadora");
const cerrarChatPropio = document.querySelector("#cerrar-chat-propio");
const volverListaChats = document.querySelector("#volver-lista-chats");
const tituloChatCerrado = document.querySelector("#titulo-chat-cerrado");
const vistasClienteChat = contenedorChatEntrenadora.querySelectorAll("[data-archivados-chat]");
const enviarChatEntrenadora = formularioChatEntrenadora.querySelector('button[type="submit"]');
const fechaChatEntrenadora = new Intl.DateTimeFormat("es-CL", { dateStyle: "short", timeStyle: "short" });
const paginaChatEntrenadora = 50;
let conversacionEntrenadora;

function fechaCierreChat(chat) {
  return chat.cerrado_en
    ? `Cerrado el ${fechaChatEntrenadora.format(new Date(chat.cerrado_en))}`
    : "Fecha de cierre no registrada";
}

function actualizarVistasChat(conversacion, deshabilitar) {
  for (const boton of vistasClienteChat) {
    const archivados = boton.dataset.archivadosChat === "true";
    boton.setAttribute("aria-pressed", String(archivados === conversacion.archivados));
    boton.disabled = deshabilitar;
  }
  if (archivoChatEntrenadora) {
    archivoChatEntrenadora.textContent = conversacion.archivados ? "Volver al chat activo" : "Historial archivado";
    archivoChatEntrenadora.disabled = deshabilitar;
  }
  if (cerrarChatPropio) {
    cerrarChatPropio.hidden = conversacion.archivados || conversacion.soloLectura || !conversacion.ultimoOrden;
    cerrarChatPropio.disabled = deshabilitar;
  }
  if (volverListaChats) {
    const detalle = conversacion.archivados && conversacion.chatCerrado;
    volverListaChats.hidden = !detalle;
    volverListaChats.disabled = deshabilitar;
    tituloChatCerrado.hidden = !detalle;
    tituloChatCerrado.textContent = detalle ? fechaCierreChat(detalle) : "";
    const indice = conversacion.archivados && !detalle;
    anterioresChatEntrenadora.textContent = indice ? "Ver chats anteriores" : "Ver mensajes anteriores";
    actualizarChatEntrenadora.textContent = indice ? "Actualizar lista" : "Actualizar mensajes";
    listaChatEntrenadora.classList.toggle("lista-chats-cerrados", indice);
    listaChatEntrenadora.setAttribute("aria-label", indice ? "Lista de chats cerrados" : "Historial de mensajes");
    for (const boton of listaChatEntrenadora.querySelectorAll("button")) boton.disabled = deshabilitar;
  }
}

function renderizarListaChatsCerrados(conversacion, chats, anteriores) {
  const filas = document.createDocumentFragment();
  for (const chat of chats) {
    const fila = document.createElement("li");
    const datos = document.createElement("div");
    const fecha = document.createElement(chat.cerrado_en ? "time" : "strong");
    if (chat.cerrado_en) fecha.dateTime = chat.cerrado_en;
    fecha.textContent = fechaCierreChat(chat);
    const cantidad = document.createElement("p");
    cantidad.textContent = chat.cantidad_mensajes === 1 ? "1 mensaje" : `${chat.cantidad_mensajes} mensajes`;
    const abrir = document.createElement("button");
    abrir.type = "button";
    abrir.className = "sesion";
    abrir.textContent = "Abrir chat";
    abrir.setAttribute("aria-label", `Abrir chat. ${fecha.textContent}`);
    abrir.addEventListener("click", () => mostrarChatCerrado(conversacion, chat));
    datos.append(fecha, cantidad);
    fila.append(datos, abrir);
    filas.append(fila);
  }
  if (anteriores) listaChatEntrenadora.append(filas);
  else listaChatEntrenadora.replaceChildren(filas);
}

function renderizarChatEntrenadora(conversacion, mensajes, anteriores) {
  const filas = document.createDocumentFragment();
  for (const mensaje of [...mensajes].reverse()) {
    const fila = document.createElement("li");
    fila.classList.toggle("chat-mensaje-propio", mensaje.de_entrenadora === conversacion.esEntrenadora);
    const autor = document.createElement("strong");
    autor.textContent = mensaje.de_entrenadora ? "Marianita" : conversacion.nombreCliente;
    const fecha = document.createElement("time");
    fecha.dateTime = mensaje.enviado;
    fecha.textContent = fechaChatEntrenadora.format(new Date(mensaje.enviado));
    const texto = document.createElement("p");
    texto.textContent = mensaje.texto;
    fila.append(autor, fecha, texto);
    if (mensaje.rutina_numero !== null && mensaje.rutina_numero !== undefined) {
      const referencia = document.createElement("p");
      referencia.className = "chat-rutina-consultada";
      referencia.textContent = `Rutina a consultar · #${mensaje.rutina_numero} · ${mensaje.rutina_titulo ?? "Rutina semanal"}`;
      fila.append(referencia);
    }
    filas.append(fila);
  }
  if (anteriores) {
    listaChatEntrenadora.prepend(filas);
    return;
  }
  listaChatEntrenadora.replaceChildren(filas);
  listaChatEntrenadora.scrollTop = listaChatEntrenadora.scrollHeight;
}

async function cargarChatEntrenadora(conversacion, anteriores = false) {
  if (!conversacion?.cliente || conversacion.cargando || conversacion.cerrando) return;
  conversacion.cargando = true;
  actualizarChatEntrenadora.disabled = true;
  anterioresChatEntrenadora.disabled = true;
  actualizarVistasChat(conversacion, true);
  let recargar = false;
  try {
    const inicioConsulta = performance.now();
    const argumentos = {
      cliente_id: conversacion.cliente,
      antes_de: anteriores ? conversacion.primero : null,
      cantidad: paginaChatEntrenadora + 1,
    };
    const archivoCliente = conversacion.archivados && !!volverListaChats;
    const chatCerrado = conversacion.chatCerrado;
    const { data, error } = await (archivoCliente
      ? chatCerrado
        ? conversacion.servicio.rpc("leer_chat_cerrado", { ...argumentos, inicio_chat: chatCerrado.inicio_orden })
        : conversacion.servicio.rpc("listar_chats_cerrados", argumentos)
      : conversacion.servicio.rpc("listar_mensajes_chat", { ...argumentos, archivados: conversacion.archivados }));
    if (conversacionEntrenadora !== conversacion) return;
    if (error) throw error;
    if (archivoCliente && !chatCerrado) {
      const chats = data.slice(0, paginaChatEntrenadora);
      conversacion.primero = chats.at(-1)?.inicio_orden ?? null;
      anterioresChatEntrenadora.hidden = data.length <= paginaChatEntrenadora;
      renderizarListaChatsCerrados(conversacion, chats, anteriores);
      estadoChatEntrenadora.textContent = chats.length || anteriores ? "" : "Todavía no hay conversaciones cerradas.";
      return;
    }
    if (!archivoCliente && anteriores && data.primer_orden_activo !== conversacion.inicioActivo) {
      recargar = true;
      return;
    }
    conversacion.inicioActivo = data.primer_orden_activo;
    clearTimeout(conversacion.temporizador);
    if (!conversacion.archivados && data.milisegundos_restantes !== null) {
      const restante = data.milisegundos_restantes - (performance.now() - inicioConsulta);
      conversacion.temporizador = setTimeout(() => {
        if (conversacionEntrenadora !== conversacion || conversacion.archivados) return;
        listaChatEntrenadora.replaceChildren();
        conversacion.ultimoOrden = null;
        if (cerrarChatPropio) cerrarChatPropio.hidden = true;
        anterioresChatEntrenadora.hidden = true;
        estadoChatEntrenadora.textContent = "Actualizando el chat activo…";
        conversacion.alLeer?.();
        if (!enviarChatEntrenadora.disabled) cargarChatEntrenadora(conversacion);
      }, Math.max(100, restante));
    }
    const filas = archivoCliente ? data : data.mensajes;
    const mensajes = filas.slice(0, paginaChatEntrenadora);
    if (!anteriores) conversacion.ultimoOrden = conversacion.archivados ? null : mensajes[0]?.orden;
    conversacion.primero = mensajes.at(-1)?.orden ?? (anteriores ? conversacion.primero : null);
    anterioresChatEntrenadora.hidden = filas.length <= paginaChatEntrenadora;
    renderizarChatEntrenadora(conversacion, mensajes, anteriores);
    estadoChatEntrenadora.textContent = mensajes.length || anteriores ? "" : chatCerrado
      ? "No hay mensajes para mostrar en este chat." : conversacion.archivados
      ? "Todavía no hay conversaciones cerradas."
      : conversacion.soloLectura ? "No hay mensajes activos." : "No hay mensajes activos. Escribe para iniciar una conversación.";
    const recibidos = conversacion.archivados || contenedorChatEntrenadora.hidden ? [] : mensajes.filter(
      (mensaje) => !mensaje.leido && mensaje.de_entrenadora !== conversacion.esEntrenadora
    );
    if (recibidos.length) {
      const { error: errorLectura } = await conversacion.servicio.from("mensajes_entrenadora")
        .update({ leido: true }).in("id", recibidos.map((mensaje) => mensaje.id));
      if (!errorLectura && conversacionEntrenadora === conversacion) conversacion.alLeer?.();
    }
  } catch {
    if (conversacionEntrenadora === conversacion) {
      estadoChatEntrenadora.textContent = "No se pudieron cargar los mensajes. Pulsa Actualizar para volver a intentarlo.";
    }
  } finally {
    conversacion.cargando = false;
    if (conversacionEntrenadora === conversacion) {
      actualizarChatEntrenadora.disabled = false;
      anterioresChatEntrenadora.disabled = false;
      actualizarVistasChat(conversacion, false);
      if (recargar) await cargarChatEntrenadora(conversacion);
    }
  }
}

async function abrirChatEntrenadora(servicio, {
  cliente, correo, nombreCliente, esEntrenadora = false, alLeer, alEnviar, archivados = false, soloLectura = false,
}) {
  clearTimeout(conversacionEntrenadora?.temporizador);
  const conversacion = { servicio, cliente, nombreCliente, esEntrenadora, alLeer, alEnviar, archivados, soloLectura };
  conversacionEntrenadora = conversacion;
  tituloChatEntrenadora.textContent = esEntrenadora ? `Chat con ${nombreCliente}` : "Chat con Marianita";
  listaChatEntrenadora.replaceChildren();
  formularioChatEntrenadora.reset();
  formularioChatEntrenadora.elements.mensaje.readOnly = false;
  formularioChatEntrenadora.hidden = true;
  enviarChatEntrenadora.disabled = false;
  actualizarChatEntrenadora.disabled = true;
  anterioresChatEntrenadora.hidden = true;
  actualizarVistasChat(conversacion, true);
  estadoChatEntrenadora.textContent = "Cargando conversación…";
  contenedorChatEntrenadora.showModal?.();
  try {
    if (esEntrenadora) {
      const { data, error } = await servicio.rpc("buscar_cuenta_para_chat", { correo });
      if (conversacionEntrenadora !== conversacion) return;
      if (error) throw error;
      if (!data) {
        estadoChatEntrenadora.textContent = "Este correo todavía no tiene una cuenta confirmada.";
        return;
      }
      conversacion.cliente = data;
    }
    formularioChatEntrenadora.hidden = conversacion.archivados || conversacion.soloLectura;
    await cargarChatEntrenadora(conversacion);
  } catch {
    if (conversacionEntrenadora === conversacion) {
      estadoChatEntrenadora.textContent = "No se pudo abrir el chat. Cierra esta ventana y vuelve a intentarlo.";
    }
  }
}

contenedorChatEntrenadora.addEventListener("close", () => {
  clearTimeout(conversacionEntrenadora?.temporizador);
  conversacionEntrenadora = undefined;
  listaChatEntrenadora.replaceChildren();
  formularioChatEntrenadora.reset();
});
actualizarChatEntrenadora.addEventListener("click", () => cargarChatEntrenadora(conversacionEntrenadora));
anterioresChatEntrenadora.addEventListener("click", () => cargarChatEntrenadora(conversacionEntrenadora, true));
function cambiarVistaChat(archivados) {
  const conversacion = conversacionEntrenadora;
  if (!conversacion?.cliente || conversacion.archivados === archivados ||
      conversacion.cargando || conversacion.cerrando || enviarChatEntrenadora.disabled) return;
  conversacion.archivados = archivados;
  conversacion.chatCerrado = null;
  clearTimeout(conversacion.temporizador);
  formularioChatEntrenadora.hidden = conversacion.archivados || conversacion.soloLectura;
  listaChatEntrenadora.replaceChildren();
  anterioresChatEntrenadora.hidden = true;
  estadoChatEntrenadora.textContent = "Cargando mensajes…";
  return cargarChatEntrenadora(conversacion);
}

function mostrarChatCerrado(conversacion, chat) {
  if (conversacion !== conversacionEntrenadora || !conversacion.archivados || conversacion.cargando) return;
  conversacion.chatCerrado = chat;
  listaChatEntrenadora.replaceChildren();
  anterioresChatEntrenadora.hidden = true;
  estadoChatEntrenadora.textContent = chat ? "Cargando conversación…" : "Cargando chats cerrados…";
  return cargarChatEntrenadora(conversacion);
}

volverListaChats?.addEventListener("click", () => {
  if (conversacionEntrenadora) mostrarChatCerrado(conversacionEntrenadora, null);
});
archivoChatEntrenadora?.addEventListener("click", () => {
  cambiarVistaChat(!conversacionEntrenadora?.archivados);
});
for (const boton of vistasClienteChat) {
  boton.addEventListener("click", () => cambiarVistaChat(boton.dataset.archivadosChat === "true"));
}

cerrarChatPropio?.addEventListener("click", async () => {
  const conversacion = conversacionEntrenadora;
  if (!conversacion?.ultimoOrden || conversacion.archivados || conversacion.soloLectura ||
      conversacion.cargando || conversacion.cerrando || enviarChatEntrenadora.disabled) return;
  const hayBorrador = formularioChatEntrenadora.elements.mensaje.value.trim();
  const aviso = hayBorrador
    ? "¿Cerrar esta conversación? El borrador se descartará y los mensajes quedarán en Chats cerrados."
    : "¿Cerrar esta conversación? Podrás leer los mensajes en Chats cerrados.";
  if (!window.confirm(aviso)) return;

  conversacion.cerrando = true;
  actualizarChatEntrenadora.disabled = anterioresChatEntrenadora.disabled = true;
  actualizarVistasChat(conversacion, true);
  estadoChatEntrenadora.textContent = "Cerrando conversación…";
  try {
    const { data, error } = await conversacion.servicio.rpc("cerrar_chat_propio", { hasta_orden: conversacion.ultimoOrden });
    if (conversacionEntrenadora !== conversacion) return;
    if (error) throw error;
    conversacion.cerrando = false;
    if (data === true) {
      formularioChatEntrenadora.reset();
      conversacion.pendiente = undefined;
      conversacion.alLeer?.();
      await cambiarVistaChat(true);
      return;
    }
    await cargarChatEntrenadora(conversacion);
    if (conversacionEntrenadora === conversacion) {
      estadoChatEntrenadora.textContent = "El chat cambió. Revisa los mensajes antes de volver a cerrarlo.";
    }
  } catch {
    if (conversacionEntrenadora === conversacion) {
      estadoChatEntrenadora.textContent = "No se pudo cerrar el chat. Inténtalo de nuevo.";
    }
  } finally {
    conversacion.cerrando = false;
    if (conversacionEntrenadora === conversacion) {
      actualizarChatEntrenadora.disabled = anterioresChatEntrenadora.disabled = false;
      actualizarVistasChat(conversacion, false);
    }
  }
});

formularioChatEntrenadora.addEventListener("submit", async (evento) => {
  evento.preventDefault();
  const conversacion = conversacionEntrenadora;
  const campo = formularioChatEntrenadora.elements.mensaje;
  const selectorRutina = formularioChatEntrenadora.elements.rutina;
  const rutinaNumero = selectorRutina?.value ? Number(selectorRutina.value) : null;
  const texto = campo.value.trim();
  if (!conversacion?.cliente || conversacion.archivados || conversacion.soloLectura ||
      conversacion.cargando || conversacion.cerrando || enviarChatEntrenadora.disabled) return;
  if (!texto) {
    estadoChatEntrenadora.textContent = "Escribe un mensaje antes de enviarlo.";
    campo.focus();
    return;
  }
  if (conversacion.pendiente?.texto !== texto || conversacion.pendiente?.rutina_numero !== rutinaNumero) {
    conversacion.pendiente = { id: crypto.randomUUID(), texto, rutina_numero: rutinaNumero };
  }
  enviarChatEntrenadora.disabled = true;
  actualizarChatEntrenadora.disabled = true;
  anterioresChatEntrenadora.disabled = true;
  actualizarVistasChat(conversacion, true);
  campo.readOnly = true;
  try {
    const { error } = await conversacion.servicio.from("mensajes_entrenadora").insert({
      ...conversacion.pendiente, cliente: conversacion.cliente, de_entrenadora: conversacion.esEntrenadora,
    });
    if (error && error.code !== "23505") throw error;
    conversacion.alEnviar?.();
    if (conversacionEntrenadora !== conversacion) return;
    conversacion.pendiente = undefined;
    campo.value = "";
    if (selectorRutina && Number(selectorRutina.value) === rutinaNumero) selectorRutina.value = "";
    await cargarChatEntrenadora(conversacion);
  } catch (error) {
    if (conversacionEntrenadora === conversacion) {
      estadoChatEntrenadora.textContent = error?.code === "PT422"
        ? "La rutina ya no está disponible. Elige otra o envía el mensaje sin seleccionar una."
        : "No se pudo enviar tu mensaje. Inténtalo otra vez.";
    }
  } finally {
    if (conversacionEntrenadora === conversacion) {
      campo.readOnly = false;
      enviarChatEntrenadora.disabled = false;
      actualizarChatEntrenadora.disabled = false;
      anterioresChatEntrenadora.disabled = false;
      actualizarVistasChat(conversacion, false);
    }
  }
});
