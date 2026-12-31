const botonMisRutinas = document.querySelector("#ver-mis-rutinas");
const botonMiProgreso = document.querySelector("#ver-mi-progreso");
const estadoMiProgreso = document.querySelector("#estado-mi-progreso");
const datosMiProgreso = document.querySelector("#datos-mi-progreso");
const periodoMiProgreso = document.querySelector("#periodo-mi-progreso");
const metricaMiProgreso = document.querySelector("#metrica-mi-progreso");
const fechaMiProgreso = document.querySelector("#fecha-mi-progreso");
let registrosMiProgreso = [];

function pintarGraficoMiProgreso() {
  const metrica = metricaMiProgreso.value;
  const grupos = agruparProgreso(registrosMiProgreso, periodoMiProgreso.value);
  const fechas = [...grupos.keys()].sort();
  if (!fechas.length) return;
  const maximo = fechas.reduce((max, fecha) => Math.max(max, grupos.get(fecha)[metrica]), 1);
  const titulo = `${metricaMiProgreso.selectedOptions[0].textContent} por ${periodoMiProgreso.value === "dia" ? "día" : "semana"}`;
  document.querySelector("#grafico-mi-progreso").replaceChildren(
    textoProgreso("h2", titulo), pintarCurvaProgreso(fechas, grupos, metrica, maximo, titulo),
  );
  document.querySelector("#valores-mi-progreso").replaceChildren(...fechas.map((fecha) =>
    textoProgreso("li", `${fechaInicioRutina(fecha)} · ${numeroProgreso.format(grupos.get(fecha)[metrica])}`)));
}

function pintarHistorialMiProgreso() {
  const filas = registrosMiProgreso.filter(({ fecha }) => fecha === fechaMiProgreso.value);
  document.querySelector("#historial-mi-progreso").replaceChildren(...filas.map((fila) =>
    textoProgreso("li", `${fila.nombre} · ${fila.series} ${fila.series === 1 ? "serie" : "series"} × ${textoMedidaSerie(fila)} · ${numeroProgreso.format(fila.peso_kg)} kg`)));
}

async function cargarMiProgreso() {
  datosMiProgreso.hidden = true;
  registrosMiProgreso = [];
  const totales = ["dias", "series", "reps", "volumen"].map((campo) => document.querySelector(`#${campo}-mi-progreso`));
  totales.forEach((nodo) => { nodo.textContent = "—"; });
  estadoMiProgreso.textContent = "Cargando tus entrenamientos…";
  botonMiProgreso.disabled = true;
  try {
    const servicio = await obtenerSupabaseRutinas("cliente");
    const { data, error } = await servicio.auth.getUser();
    if (error || !data.user?.email) {
      location.replace("acceso.html");
      return;
    }
    const { id, email } = data.user;
    if (sessionStorage.getItem("marianitas_fitness.primera-clave") === email.toLowerCase()) {
      location.replace("acceso.html?crear=1");
      return;
    }
    cargarPulsoCliente(servicio, data.user);
    const [rutinas, registros] = await Promise.all([
      leerPaginasProgreso(() => servicio.from("rutinas_publicadas").select("numero,semana").eq("correo", email.toLowerCase()).order("numero")),
      leerPaginasProgreso(() => servicio.from("registros_entrenamiento").select("rutina,fecha,ejercicio,series,repeticiones,segundos,peso_kg")
        .eq("usuario", id).order("fecha", { ascending: false }).order("rutina").order("ejercicio").order("numero_serie")),
    ]);
    const nombres = new Map();
    for (const { numero, semana } of rutinas) {
      for (const [dia] of diasDeportista) {
        if (!diaConEntrenamiento(semana, dia)) continue;
        clavesEjerciciosRutina(dia, semana[dia]).forEach((clave, indice) =>
          nombres.set(JSON.stringify([numero, clave]), semana[dia][indice].nombre));
      }
    }
    registrosMiProgreso = registros.map((fila) => ({
      ...fila, nombre: nombres.get(JSON.stringify([fila.rutina, fila.ejercicio])) ?? "Ejercicio de una rutina anterior",
    }));
    const dias = agruparProgreso(registrosMiProgreso, "dia");
    const valores = [dias.size, ...["series", "repeticiones", "volumen"].map((campo) =>
      [...dias.values()].reduce((suma, dia) => suma + dia[campo], 0))];
    totales.forEach((nodo, indice) => { nodo.textContent = numeroProgreso.format(valores[indice]); });
    estadoMiProgreso.textContent = dias.size ? "" : "Cuando guardes tu primera serie, aparecerá aquí.";
    if (!dias.size) return;
    const anterior = fechaMiProgreso.value;
    fechaMiProgreso.replaceChildren(...[...dias.keys()].sort().reverse().map((fecha) => new Option(fechaInicioRutina(fecha), fecha)));
    if (dias.has(anterior)) fechaMiProgreso.value = anterior;
    pintarGraficoMiProgreso();
    pintarHistorialMiProgreso();
    datosMiProgreso.hidden = false;
  } catch {
    estadoMiProgreso.textContent = "No pudimos cargar tu progreso. Vuelve a pulsar Mi progreso para intentar de nuevo.";
  } finally {
    botonMiProgreso.disabled = false;
  }
}

function mostrarVistaEntrenamiento(seleccionado) {
  for (const boton of [botonMisRutinas, botonMiProgreso, abrirChatCliente]) {
    const activo = boton === seleccionado;
    const vista = document.getElementById(boton.getAttribute("aria-controls"));
    boton.setAttribute("aria-pressed", String(activo));
    vista.hidden = !activo;
    if (activo) {
      document.querySelector(".panel-deportista h1").textContent = vista.getAttribute("aria-label");
      document.querySelector("#icono-vista-deportista").textContent = boton.firstElementChild.textContent;
    }
  }
}

botonMisRutinas.addEventListener("click", () => mostrarVistaEntrenamiento(botonMisRutinas));
botonMiProgreso.addEventListener("click", () => {
  mostrarVistaEntrenamiento(botonMiProgreso);
  cargarMiProgreso();
});
abrirChatCliente.addEventListener("click", () => {
  if (!usuarioChatCliente) return;
  mostrarVistaEntrenamiento(abrirChatCliente);
  mostrarChatCliente();
});
periodoMiProgreso.addEventListener("change", pintarGraficoMiProgreso);
metricaMiProgreso.addEventListener("change", pintarGraficoMiProgreso);
fechaMiProgreso.addEventListener("change", pintarHistorialMiProgreso);
window.addEventListener("pageshow", (evento) => {
  if (evento.persisted && botonMiProgreso.getAttribute("aria-pressed") === "true") cargarMiProgreso();
});
if (modoDemoChat) abrirChatCliente.click();
