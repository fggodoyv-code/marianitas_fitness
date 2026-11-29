const clave = "marianitas_fitness.rutinas";
const formulario = document.querySelector("#formulario");
const nombre = formulario.elements.nombre;
const lista = document.querySelector("#rutinas");
const vacio = document.querySelector("#vacio");
const estado = document.querySelector("#estado");
const totalRutinas = document.querySelector("#total-rutinas");
let rutinas = [];

try {
  const guardadas = JSON.parse(localStorage.getItem(clave) ?? "[]");
  if (Array.isArray(guardadas)) rutinas = guardadas;
} catch {
  estado.textContent = "No se pudieron cargar las rutinas guardadas.";
}

function guardar(mensaje) {
  try {
    localStorage.setItem(clave, JSON.stringify(rutinas));
    estado.textContent = mensaje;
  } catch {
    estado.textContent = "El navegador no pudo guardar el cambio. Estará disponible mientras tengas la página abierta.";
  }
}

function mostrarRutinas() {
  totalRutinas.textContent = rutinas.length;
  lista.replaceChildren();
  vacio.hidden = rutinas.length > 0;

  for (const rutina of rutinas) {
    const elemento = document.createElement("li");
    const etiqueta = document.createElement("label");
    const completada = document.createElement("input");
    completada.type = "checkbox";
    completada.checked = rutina.completada;
    etiqueta.append(completada, rutina.nombre);
    completada.addEventListener("change", () => {
      rutina.completada = completada.checked;
      guardar(completada.checked ? "Rutina completada." : "Rutina pendiente.");
    });
    elemento.append(etiqueta);

    if (rutina.ejercicios) {
      const ejercicios = document.createElement("p");
      ejercicios.textContent = rutina.ejercicios;
      elemento.append(ejercicios);
    }

    const eliminar = document.createElement("button");
    eliminar.type = "button";
    eliminar.className = "eliminar";
    eliminar.textContent = "Eliminar";
    eliminar.setAttribute("aria-label", `Eliminar rutina ${rutina.nombre}`);
    eliminar.addEventListener("click", () => {
      rutinas = rutinas.filter((guardada) => guardada !== rutina);
      guardar("Rutina eliminada.");
      mostrarRutinas();
      nombre.focus();
    });
    elemento.append(eliminar);
    lista.append(elemento);
  }
}

nombre.addEventListener("input", () => nombre.setCustomValidity(""));
formulario.addEventListener("submit", (evento) => {
  evento.preventDefault();
  const titulo = nombre.value.trim();
  if (!titulo) {
    nombre.setCustomValidity("Escribe un nombre para la rutina.");
    nombre.reportValidity();
    return;
  }
  rutinas.push({
    nombre: titulo,
    ejercicios: formulario.elements.ejercicios.value.trim(),
    completada: false,
  });
  guardar("Rutina agregada.");
  mostrarRutinas();
  formulario.reset();
  nombre.focus();
});

mostrarRutinas();
