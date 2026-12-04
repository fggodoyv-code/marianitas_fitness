const vistas = [...document.querySelectorAll("[data-vista]")];
const enlaces = document.querySelectorAll(".lateral nav a");

function mostrarVista() {
  const destino = vistas.find((vista) => "#" + vista.id === location.hash) ?? vistas[0];
  for (const vista of vistas) vista.hidden = vista !== destino;
  for (const enlace of enlaces) {
    if (enlace.hash === "#" + destino.id) {
      enlace.setAttribute("aria-current", "page");
    } else {
      enlace.removeAttribute("aria-current");
    }
  }
  if (destino.id === "progreso" && !document.querySelector("#panel-administrador").hidden) cargarProgreso();
}

function navegarVista(hash) {
  if (location.hash !== hash) history.pushState(null, "", hash);
  mostrarVista();
}

for (const enlace of enlaces) {
  enlace.addEventListener("click", (evento) => {
    if (evento.button !== 0 || evento.ctrlKey || evento.metaKey || evento.shiftKey || evento.altKey) return;
    evento.preventDefault();
    navegarVista(enlace.hash);
  });
}

window.addEventListener("hashchange", mostrarVista);
mostrarVista();
