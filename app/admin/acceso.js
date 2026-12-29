const panelAdministrador = document.querySelector("#panel-administrador");
const estadoSesionAdmin = document.querySelector("#estado-sesion-admin");
const cerrarSesionAdmin = document.querySelector("#cerrar-sesion-admin");

async function comprobarAdministrador() {
  panelAdministrador.hidden = true;
  cerrarSesionAdmin.hidden = true;
  estadoSesionAdmin.hidden = false;
  try {
    const servicio = await obtenerSupabaseRutinas("administrador");
    const usuario = await servicio.auth.getUser();
    if (usuario.error || !usuario.data.user) {
      location.replace("acceso.html?admin=1");
      return;
    }
    const permiso = await servicio.rpc("es_admin_marianitas");
    if (permiso.error || permiso.data !== true) {
      await servicio.auth.signOut({ scope: "local" });
      location.replace("acceso.html?admin=1");
      return;
    }
    administradorRutinas = servicio;
    botonConexionRutinas.textContent = "Almacenamiento conectado";
    panelAdministrador.hidden = false;
    cerrarSesionAdmin.hidden = false;
    estadoSesionAdmin.hidden = true;
    if (location.hash === "#progreso") cargarProgreso();
    const respaldado = await respaldarPanel(true);
    // Sin la copia en línea, un navegador nuevo no debe empezar una lista de fichas aparte.
    if (respaldado || localStorage.getItem(claveClientes) !== null) cargarSolicitudes();
  } catch {
    estadoSesionAdmin.textContent = "No se pudo verificar tu acceso. Recarga la página para volver a intentarlo.";
  }
}

cerrarSesionAdmin.addEventListener("click", async () => {
  cerrarSesionAdmin.disabled = true;
  try {
    const resultado = await administradorRutinas.auth.signOut({ scope: "local" });
    if (resultado.error) throw resultado.error;
    panelAdministrador.hidden = true;
    location.replace("acceso.html?admin=1");
  } catch {
    estadoSesionAdmin.textContent = "No se pudo cerrar la sesión. Vuelve a intentarlo.";
    estadoSesionAdmin.hidden = false;
  } finally {
    cerrarSesionAdmin.disabled = false;
  }
});
window.addEventListener("pageshow", (evento) => {
  if (evento.persisted) comprobarAdministrador();
});
comprobarAdministrador();
