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
}

window.addEventListener("hashchange", mostrarVista);
mostrarVista();
