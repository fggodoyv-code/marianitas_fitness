const estadoMisRutinas = document.querySelector("#estado-mis-rutinas");
const listaMisRutinas = document.querySelector("#lista-mis-rutinas");
const cerrarSesionCliente = document.querySelector("#cerrar-sesion-cliente");
let servicioMisRutinas;

function mostrarDiasPlanCliente(semana, hoy) {
  const lista = document.createElement("ul");
  lista.className = "dias-plan-cliente";
  lista.setAttribute("aria-label", "Días de entrenamiento");
  for (const [dia, nombre] of diasDeportista) {
    const casilla = document.createElement("li");
    const entrena = diaConEntrenamiento(semana, dia);
    casilla.classList.toggle("dia-entrenamiento", entrena);
    if (dia === hoy) casilla.setAttribute("aria-current", "date");
    casilla.title = `${nombre}: ${entrena ? "Entrenamiento" : "Sin entrenamiento"}`;
    casilla.setAttribute("aria-label", casilla.title);
    casilla.textContent = nombre.slice(0, 2);
    lista.append(casilla);
  }
  return lista;
}

async function cargarMisRutinas() {
  listaMisRutinas.hidden = true;
  listaMisRutinas.replaceChildren();
  cerrarSesionCliente.hidden = true;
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
    cargarPerfilCliente(servicioMisRutinas, data.user);
    const resultado = await servicioMisRutinas.from("rutinas_publicadas")
      .select("numero,actualizado,semana").eq("correo", data.user.email.toLowerCase())
      .order("actualizado", { ascending: false });
    if (resultado.error) throw resultado.error;
    if (!resultado.data.length) {
      estadoMisRutinas.textContent = "Todavía no tienes rutinas publicadas para este correo.";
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
    location.replace("index.html");
  } catch {
    estadoMisRutinas.textContent = "No se pudo cerrar la sesión. Vuelve a intentarlo.";
  } finally {
    cerrarSesionCliente.disabled = false;
  }
});
window.addEventListener("pageshow", (evento) => {
  if (evento.persisted) cargarMisRutinas();
});
cargarMisRutinas();
