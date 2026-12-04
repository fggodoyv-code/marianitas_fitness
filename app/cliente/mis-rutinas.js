const estadoMisRutinas = document.querySelector("#estado-mis-rutinas");
const listaMisRutinas = document.querySelector("#lista-mis-rutinas");
const cerrarSesionCliente = document.querySelector("#cerrar-sesion-cliente");
let servicioMisRutinas;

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
    cerrarSesionCliente.hidden = false;
    const resultado = await servicioMisRutinas.from("rutinas_publicadas")
      .select("numero,actualizado").eq("correo", data.user.email.toLowerCase())
      .order("actualizado", { ascending: false });
    if (resultado.error) throw resultado.error;
    if (!resultado.data.length) {
      estadoMisRutinas.textContent = "Todavía no tienes rutinas publicadas para este correo.";
      return;
    }
    const fechaRutina = new Intl.DateTimeFormat("es-CL", { dateStyle: "long" });
    for (const rutina of resultado.data) {
      const fila = document.createElement("li");
      fila.className = "panel";
      const titulo = document.createElement("h2");
      titulo.textContent = `Rutina semanal · ${rutina.numero}`;
      const fecha = document.createElement("p");
      fecha.textContent = `Actualizada el ${fechaRutina.format(new Date(rutina.actualizado))}`;
      const enlace = document.createElement("a");
      enlace.href = "rutina-cliente.html?numero=" + encodeURIComponent(rutina.numero);
      enlace.className = "accion";
      enlace.textContent = "Ver rutina";
      fila.append(titulo, fecha, enlace);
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
    location.replace("acceso.html");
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
