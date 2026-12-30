const estadoMisRutinas = document.querySelector("#estado-mis-rutinas");
const listaMisRutinas = document.querySelector("#lista-mis-rutinas");
const cerrarSesionCliente = document.querySelector("#cerrar-sesion-cliente");
const abrirChatCliente = document.querySelector("#abrir-chat-cliente");
const rutinaReferenciaChat = document.querySelector("#rutina-referencia-chat");
const modoDemoChat = (location.protocol === "file:" || ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname))
  && new URLSearchParams(location.search).get("demo-chat") === "1";
let servicioMisRutinas;
let usuarioChatCliente;
const avisoCompletarPerfil = document.querySelector("#completar-perfil");
const avisoEnPreparacion = document.querySelector("#rutina-en-preparacion");

function saludarCliente(usuario) {
  const nombre = nombreClienteCuenta(usuario).split(" ")[0];
  document.querySelector("#saludo-cliente").textContent = nombre ? `Hola, ${nombre}` : "";
}

async function revisarChatCliente() {
  const usuario = usuarioChatCliente;
  if (!usuario || modoDemoChat) return;
  try {
    const { data, error } = await servicioMisRutinas.from("mensajes_entrenadora")
      .select("id").eq("cliente", usuario).eq("de_entrenadora", true).eq("leido", false).limit(1);
    if (!error && usuario === usuarioChatCliente) {
      document.querySelector("#chat-cliente-pendiente").hidden = !data.length;
    }
  } catch {
    // El chat sigue disponible aunque falle la consulta del indicador.
  }
}
window.addEventListener("focus", revisarChatCliente);

function mostrarChatCliente() {
  if (conversacionEntrenadora && conversacionEntrenadora.cliente === usuarioChatCliente) {
    if (!enviarChatEntrenadora.disabled) cargarChatEntrenadora(conversacionEntrenadora);
    return;
  }
  abrirChatEntrenadora(servicioMisRutinas, {
    cliente: usuarioChatCliente, nombreCliente: "Tú", alLeer: revisarChatCliente,
    archivados: modoDemoChat, soloLectura: modoDemoChat,
  });
}

function prepararChatDemo() {
  const inicio = Date.now() - 2 * 86_400_000;
  const mensajes = [
    { de_entrenadora: false, texto: "Hola, Marianita. ¿Puedo cambiar el ejercicio de la última parte de la rutina?", rutina_numero: 1001, rutina_titulo: "Rutina semanal de ejemplo" },
    { de_entrenadora: true, texto: "¡Hola! Claro. Cuéntame qué parte te cuesta y vemos cómo adaptarla." },
    { de_entrenadora: false, texto: "El último ejercicio me cuesta cuando entreno en casa." },
    { de_entrenadora: true, texto: "Gracias por avisarme. Lo revisamos y buscamos una opción que puedas hacer en casa." },
  ].map((mensaje, indice) => ({
    ...mensaje, id: `ejemplo-${indice}`, orden: indice + 3, leido: true,
    enviado: new Date(inicio + indice * 5 * 60_000).toISOString(),
  })).reverse();
  const mensajesAnteriores = [
    { id: "ejemplo-anterior-2", orden: 2, de_entrenadora: true, leido: true,
      enviado: new Date(inicio - 4 * 86_400_000 + 600_000).toISOString(),
      texto: "¡Sí! Puedes revisar los detalles de cada ejercicio en tu rutina." },
    { id: "ejemplo-anterior-1", orden: 1, de_entrenadora: false, leido: true,
      enviado: new Date(inicio - 4 * 86_400_000).toISOString(),
      texto: "Hola, ¿puedo revisar los detalles de los ejercicios antes de entrenar?" },
  ];
  const chats = [
    { inicio_orden: 3, cerrado_en: new Date(Date.parse(mensajes[0].enviado) + 86_400_000).toISOString(), cantidad_mensajes: mensajes.length },
    { inicio_orden: 1, cerrado_en: new Date(Date.parse(mensajesAnteriores[0].enviado) + 86_400_000).toISOString(), cantidad_mensajes: mensajesAnteriores.length },
  ];
  const mensajeActivo = {
    id: "ejemplo-activo", orden: 7, de_entrenadora: false, leido: true,
    enviado: new Date(inicio + 86_400_000 + 3_600_000).toISOString(),
    texto: "Hola, Marianita. Tengo una duda sobre mi próxima rutina.",
  };
  servicioMisRutinas = {
    rpc: async (nombre, { inicio_chat }) => {
      if (nombre === "listar_chats_cerrados") return { data: chats };
      if (nombre === "leer_chat_cerrado") return { data: inicio_chat === 3 ? mensajes : mensajesAnteriores };
      return { data: { mensajes: [mensajeActivo], primer_orden_activo: 7, milisegundos_restantes: null } };
    },
  };
  usuarioChatCliente = "ejemplo-local";
  abrirChatCliente.hidden = false;
  document.querySelector("#aviso-chat-demo").hidden = false;
  document.querySelector("#ver-mi-progreso").disabled = true;
  estadoMisRutinas.textContent = "Esta vista local incluye un ejemplo en Chat con Marianita.";
}

function mostrarDiasPlanCliente(semana, hoy) {
  const lista = document.createElement("ul");
  lista.className = "dias-plan-cliente";
  lista.setAttribute("aria-label", "Días de entrenamiento");
  for (const [dia, nombre] of diasDeportista) {
    const casilla = document.createElement("li");
    const entrena = diaConEntrenamiento(semana, dia);
    casilla.classList.toggle("dia-entrenamiento", entrena);
    if (dia === hoy) casilla.setAttribute("aria-current", "date");
    casilla.title = `${nombreDiaConTitulo(dia, nombre, semana?._plan?.titulosDias)}, ${entrena ? "con entrenamiento" : "sin entrenamiento"}`;
    casilla.setAttribute("aria-label", casilla.title);
    casilla.textContent = nombre.slice(0, 2);
    lista.append(casilla);
  }
  return lista;
}

async function cargarMisRutinas() {
  const usuarioAnterior = usuarioChatCliente;
  const referenciaAnterior = rutinaReferenciaChat.value;
  listaMisRutinas.hidden = true;
  listaMisRutinas.replaceChildren();
  cerrarSesionCliente.hidden = true;
  avisoCompletarPerfil.hidden = avisoEnPreparacion.hidden = true;
  abrirChatCliente.hidden = true;
  contenedorChatEntrenadora.hidden = true;
  document.querySelector("#chat-cliente-pendiente").hidden = true;
  usuarioChatCliente = undefined;
  rutinaReferenciaChat.replaceChildren(new Option("Cargando tus rutinas…", ""));
  rutinaReferenciaChat.disabled = true;
  try {
    servicioMisRutinas = await obtenerSupabaseRutinas("cliente");
    const { data, error } = await servicioMisRutinas.auth.getUser();
    if (error || !data.user?.email) {
      location.replace("acceso.html");
      return;
    }
    if (sessionStorage.getItem("marianitas_fitness.primera-clave") === data.user.email.toLowerCase()) {
      location.replace("acceso.html?crear=1");
      return;
    }
    cerrarSesionCliente.hidden = false;
    usuarioChatCliente = data.user.id;
    abrirChatCliente.hidden = false;
    if (abrirChatCliente.getAttribute("aria-pressed") === "true") {
      contenedorChatEntrenadora.hidden = false;
      mostrarChatCliente();
    }
    revisarChatCliente();
    cargarPerfilCliente(servicioMisRutinas, data.user);
    saludarCliente(data.user);
    const resultado = await servicioMisRutinas.from("rutinas_publicadas")
      .select("numero,actualizado,semana").eq("correo", data.user.email.toLowerCase())
      .order("actualizado", { ascending: false });
    if (resultado.error) throw resultado.error;
    const opciones = resultado.data.map(({ numero, semana }) =>
      new Option(`#${numero} · ${semana?._plan?.titulo || "Rutina semanal"}`, numero));
    rutinaReferenciaChat.replaceChildren(
      new Option(opciones.length ? "Sin rutina seleccionada" : "Todavía no tienes rutinas publicadas", ""),
      ...opciones,
    );
    if (usuarioAnterior === usuarioChatCliente && opciones.some((opcion) => opcion.value === referenciaAnterior)) {
      rutinaReferenciaChat.value = referenciaAnterior;
    }
    rutinaReferenciaChat.disabled = opciones.length === 0;
    if (!resultado.data.length) {
      estadoMisRutinas.textContent = "";
      (perfilClienteCompleto(data.user) ? avisoEnPreparacion : avisoCompletarPerfil).hidden = false;
      return;
    }
    const fechaRutina = new Intl.DateTimeFormat("es-CL", { dateStyle: "long" });
    const [hoy] = diaActualRutina();
    const fechaHoy = fechaActualEnChile();
    for (const rutina of resultado.data) {
      const plan = rutina.semana?._plan;
      const fila = document.createElement("li");
      fila.className = "panel tarjeta-mis-rutinas";
      const cabecera = document.createElement("div");
      cabecera.className = "titulo-seguimiento-rutina";
      const titulo = document.createElement("h2");
      titulo.textContent = plan?.titulo || `Rutina semanal · ${rutina.numero}`;
      const fechaFin = calcularFinRutina(plan?.inicio, plan?.semanas);
      const seguimiento = fechaFin && estadoDiasRestantesRutina((fechaFin - fechaHoy) / 86_400_000);
      if (seguimiento) cabecera.append(luzFinRutina(seguimiento));
      cabecera.append(titulo);
      const fecha = document.createElement("p");
      fecha.textContent = `Actualizada el ${fechaRutina.format(new Date(rutina.actualizado))}`;
      const enlace = document.createElement("a");
      enlace.href = "rutina-cliente.html?numero=" + encodeURIComponent(rutina.numero);
      enlace.className = "accion";
      enlace.textContent = "Ver rutina";
      const duracion = document.createElement("p");
      duracion.textContent = `Duración: ${duracionRutina(plan?.semanas)}`;
      const inicio = document.createElement("p");
      inicio.textContent = `Inicio: ${fechaInicioRutina(plan?.inicio)}`;
      const datos = document.createElement("div");
      datos.className = "datos-tarjeta-rutina";
      const fin = document.createElement("p");
      fin.textContent = `Fin de rutina: ${mostrarFechaRutina(fechaFin)}`;
      datos.append(duracion, inicio, fin);
      if (seguimiento) {
        const plazo = document.createElement("p");
        plazo.textContent = seguimiento.texto;
        datos.append(plazo);
      }
      fecha.className = "fecha-tarjeta-rutina";
      fila.append(cabecera, datos, mostrarDiasPlanCliente(rutina.semana, hoy), fecha, enlace);
      listaMisRutinas.append(fila);
    }
    estadoMisRutinas.textContent = "";
    listaMisRutinas.hidden = false;
  } catch {
    rutinaReferenciaChat.replaceChildren(new Option("No se pudieron cargar tus rutinas", ""));
    rutinaReferenciaChat.disabled = true;
    estadoMisRutinas.textContent = "No se pudieron cargar tus rutinas. Recarga la página para volver a intentarlo.";
  }
}

cerrarSesionCliente.addEventListener("click", async () => {
  cerrarSesionCliente.disabled = true;
  try {
    const resultado = await servicioMisRutinas.auth.signOut({ scope: "local" });
    if (resultado.error) throw resultado.error;
    listaMisRutinas.hidden = true;
    listaMisRutinas.replaceChildren();
    abrirChatCliente.hidden = true;
    contenedorChatEntrenadora.hidden = true;
    usuarioChatCliente = undefined;
    location.replace("index.html");
  } catch {
    estadoMisRutinas.textContent = "No se pudo cerrar la sesión. Vuelve a intentarlo.";
  } finally {
    cerrarSesionCliente.disabled = false;
  }
});
window.addEventListener("pageshow", (evento) => {
  if (evento.persisted && !modoDemoChat) cargarMisRutinas();
});
if (modoDemoChat) prepararChatDemo();
else cargarMisRutinas();
