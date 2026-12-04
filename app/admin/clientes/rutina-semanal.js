const dialogoRutinaSemanal = document.querySelector("#rutina-cliente");
const formularioRutinaSemanal = document.querySelector("#formulario-rutina-semanal");
const diasRutina = [...formularioRutinaSemanal.querySelectorAll('input[name="dia"]')];
const listaEjerciciosDia = document.querySelector("#ejercicios-del-dia");
const tituloDiaRutina = document.querySelector("#titulo-dia-rutina");
const diaRutinaVacio = document.querySelector("#dia-rutina-vacio");
const selectorEjercicioRutina = document.querySelector("#ejercicio-rutina");
const sugerenciasEjercicioRutina = document.querySelector("#sugerencias-ejercicio-rutina");
const comboEjercicioRutina = document.querySelector("#combo-ejercicio-rutina");
const panelEjerciciosRutina = document.querySelector("#panel-ejercicios-rutina");
const mostrarEjerciciosRutina = document.querySelector("#mostrar-ejercicios-rutina");
const sinSugerenciasRutina = document.querySelector("#sin-sugerencias-rutina");
const formularioPlanificacion = document.querySelector("#selector-catalogo-rutina");
const estadoPlanificacion = document.querySelector("#estado-planificacion-rutina");
const errorRutinaSemanal = document.querySelector("#error-rutina-cliente");
const mapaPlanificacion = document.querySelector("#ejercicios .filtro-corporal").cloneNode(true);
mapaPlanificacion.setAttribute("aria-labelledby", "titulo-mapa-planificacion");
mapaPlanificacion.querySelector("#titulo-mapa-corporal").id = "titulo-mapa-planificacion";
const resultadoZonaRutina = mapaPlanificacion.querySelector("#resultado-zona");
resultadoZonaRutina.removeAttribute("id");
document.querySelector("#mapa-planificacion").append(mapaPlanificacion);

let agendaRutina = {};
let opcionesEjercicioRutina = new Map();
let guardarRutinaSemanal;
let zonaRutina = "";
let opcionActivaRutina = -1;
const seleccionarZonaRutina = conectarFiltroCorporal(mapaPlanificacion, (zona) => {
  const ejercicioSeleccionado = opcionesEjercicioRutina.get(selectorEjercicioRutina.value);
  if (ejercicioSeleccionado && !ejercicioCoincideConZona(ejercicioSeleccionado, zona)) {
    selectorEjercicioRutina.value = "";
  }
  zonaRutina = zona;
  actualizarCatalogoRutina();
});

function botonEjercicioDia(texto, etiqueta, clase, accion) {
  const boton = document.createElement("button");
  boton.type = "button";
  boton.className = clase;
  boton.textContent = texto;
  boton.setAttribute("aria-label", etiqueta);
  boton.addEventListener("click", accion);
  return boton;
}

function habilitarArrastreEjercicio(cabecera, elemento, ejercicios, indice) {
  cabecera.addEventListener("pointerdown", (inicio) => {
    if (inicio.isPrimary === false || inicio.button !== 0 || ejercicios.length < 2) return;
    inicio.preventDefault();
    cabecera.setPointerCapture(inicio.pointerId);
    const filas = Array.from(listaEjerciciosDia.children).filter((fila) => fila !== elemento);
    const vista = document.createElement("div");
    vista.className = "vista-ejercicio-arrastrado";
    vista.setAttribute("aria-hidden", "true");
    vista.textContent = ejercicios[indice].nombre;
    dialogoRutinaSemanal.append(vista);
    elemento.classList.add("ejercicio-arrastrado");
    let destino = null;
    let insercion = indice;
    let puntero = inicio;
    let animacion;

    const limpiarDestino = () => destino?.classList.remove("soltar-antes", "soltar-despues");
    const actualizarPosicion = () => {
      vista.style.left = `${puntero.clientX}px`;
      vista.style.top = `${puntero.clientY}px`;
      limpiarDestino();
      const siguiente = filas.findIndex((fila) => {
        const rectangulo = fila.getBoundingClientRect();
        return puntero.clientY < rectangulo.top + rectangulo.height / 2;
      });
      insercion = siguiente < 0 ? filas.length : siguiente;
      destino = filas[siguiente] ?? filas.at(-1);
      destino.classList.add(siguiente < 0 ? "soltar-despues" : "soltar-antes");
    };
    const desplazar = () => {
      const { top, bottom } = dialogoRutinaSemanal.getBoundingClientRect();
      const paso = puntero.clientY < top + 36 ? -8 : puntero.clientY > bottom - 36 ? 8 : 0;
      if (paso) {
        dialogoRutinaSemanal.scrollTop += paso;
        actualizarPosicion();
      }
      animacion = requestAnimationFrame(desplazar);
    };
    const mover = (evento) => {
      if (evento.pointerId !== inicio.pointerId) return;
      puntero = evento;
      actualizarPosicion();
    };
    const terminar = (evento) => {
      if (evento.pointerId !== inicio.pointerId) return;
      if (evento.type === "pointerup") mover(evento);
      cancelAnimationFrame(animacion);
      limpiarDestino();
      vista.remove();
      elemento.classList.remove("ejercicio-arrastrado");
      cabecera.removeEventListener("pointermove", mover);
      cabecera.removeEventListener("pointerup", terminar);
      cabecera.removeEventListener("pointercancel", terminar);
      cabecera.removeEventListener("lostpointercapture", terminar);
      if (evento.type !== "pointerup" || !elemento.isConnected) return;
      if (insercion === indice) return;
      ejercicios.splice(insercion, 0, ejercicios.splice(indice, 1)[0]);
      mostrarDiaRutina();
    };

    cabecera.addEventListener("pointermove", mover);
    cabecera.addEventListener("pointerup", terminar);
    cabecera.addEventListener("pointercancel", terminar);
    cabecera.addEventListener("lostpointercapture", terminar);
    actualizarPosicion();
    animacion = requestAnimationFrame(desplazar);
  });
}

function mostrarDiaRutina() {
  const dia = diasRutina.find((opcion) => opcion.checked);
  const ejercicios = agendaRutina[dia.value];
  tituloDiaRutina.textContent = dia.getAttribute("aria-label");
  diaRutinaVacio.hidden = ejercicios.length > 0;
  listaEjerciciosDia.replaceChildren();

  ejercicios.forEach((ejercicio, indice) => {
    const elemento = document.createElement("li");
    const cabecera = document.createElement("div");
    cabecera.className = "cabecera-ejercicio-dia";
    const tirador = document.createElement("span");
    tirador.className = "tirador-ejercicio";
    tirador.title = "Arrastra para cambiar el orden";
    tirador.setAttribute("aria-hidden", "true");
    habilitarArrastreEjercicio(cabecera, elemento, ejercicios, indice);
    const nombre = document.createElement("strong");
    nombre.textContent = ejercicio.nombre;
    cabecera.append(tirador, nombre);
    elemento.append(cabecera);
    const descanso = [
      ejercicio.descansoMinutos && `${ejercicio.descansoMinutos} min`,
      ejercicio.descansoSegundos && `${ejercicio.descansoSegundos} s`,
    ].filter(Boolean).join(" ");
    const detalle = [
      ejercicio.equipo && `Equipamiento: ${ejercicio.equipo}`,
      ejercicio.series && `Series: ${ejercicio.series}`,
      ejercicio.repeticiones && `Repeticiones: ${ejercicio.repeticiones}`,
      ejercicio.peso && `Peso: ${ejercicio.peso}`,
      descanso && `Descanso: ${descanso}`,
    ].filter(Boolean).join(" · ");
    for (const texto of [detalle, ejercicio.indicacion].filter(Boolean)) {
      const linea = document.createElement("p");
      linea.textContent = texto;
      elemento.append(linea);
    }
    const acciones = document.createElement("div");
    acciones.className = "acciones-ficha";
    for (const [paso, simbolo, direccion] of [[-1, "↑", "arriba"], [1, "↓", "abajo"]]) {
      const destino = indice + paso;
      const mover = botonEjercicioDia(simbolo, `Mover ${ejercicio.nombre} hacia ${direccion}`, "icono-ficha", () => {
        [ejercicios[indice], ejercicios[destino]] = [ejercicios[destino], ejercicios[indice]];
        mostrarDiaRutina();
        const botones = listaEjerciciosDia.children[destino].querySelectorAll("button");
        const siguiente = botones[paso === -1 ? 0 : 1];
        (siguiente.disabled ? botones[paso === -1 ? 1 : 0] : siguiente).focus();
      });
      mover.title = `Mover hacia ${direccion}`;
      mover.disabled = destino < 0 || destino >= ejercicios.length;
      acciones.append(mover);
    }
    acciones.append(botonEjercicioDia("Quitar", `Quitar ${ejercicio.nombre} del día`, "eliminar", () => {
      ejercicios.splice(indice, 1);
      mostrarDiaRutina();
      const fila = listaEjerciciosDia.children[Math.min(indice, ejercicios.length - 1)];
      (fila?.querySelector(".eliminar") ?? dia).focus();
    }));
    elemento.append(acciones);
    listaEjerciciosDia.append(elemento);
  });
}

function abrirRutinaSemanal(nombre, rutina, guardar) {
  agendaRutina = Object.fromEntries(diasRutina.map(({ value }) => {
    const ejercicios = rutina?.[value] ?? [];
    const claves = clavesEjerciciosRutina(value, ejercicios);
    return [value, ejercicios.map((ejercicio, indice) => ({ ...ejercicio, idSeguimiento: claves[indice] }))];
  }));
  guardarRutinaSemanal = guardar;
  diasRutina[0].checked = true;
  document.querySelector("#nombre-rutina-cliente").textContent = nombre;
  errorRutinaSemanal.textContent = "";
  formularioPlanificacion.reset();
  estadoPlanificacion.textContent = "";
  seleccionarZonaRutina("");
  mostrarDiaRutina();
  dialogoRutinaSemanal.showModal();
}

function actualizarCatalogoRutina() {
  const valor = selectorEjercicioRutina.value;
  const busqueda = opcionesEjercicioRutina.has(valor) ? "" : normalizarNombreEjercicio(valor);
  opcionesEjercicioRutina = new Map();
  sugerenciasEjercicioRutina.replaceChildren();
  opcionActivaRutina = -1;
  selectorEjercicioRutina.removeAttribute("aria-activedescendant");
  for (const ejercicio of ejerciciosGuardados) {
    if (!ejercicioCoincideConZona(ejercicio, zonaRutina)) continue;
    const nombre = ejercicio.nombre;
    let etiqueta = nombre;
    for (let numero = 2; opcionesEjercicioRutina.has(etiqueta); numero++) {
      etiqueta = `${nombre} (${numero})`;
    }
    opcionesEjercicioRutina.set(etiqueta, ejercicio);
    if (!normalizarNombreEjercicio(`${etiqueta} ${ejercicio.equipo ?? ""}`).includes(busqueda)) continue;
    const opcion = document.createElement("li");
    opcion.id = `sugerencia-rutina-${sugerenciasEjercicioRutina.childElementCount}`;
    opcion.dataset.etiqueta = etiqueta;
    opcion.setAttribute("role", "option");
    opcion.setAttribute("aria-selected", String(etiqueta === valor));
    opcion.textContent = etiqueta;
    opcion.addEventListener("mousedown", (evento) => evento.preventDefault());
    opcion.addEventListener("click", () => elegirEjercicioRutina(etiqueta));
    sugerenciasEjercicioRutina.append(opcion);
  }
  formularioPlanificacion.hidden = ejerciciosGuardados.length === 0;
  document.querySelector("#catalogo-rutina-vacio").hidden = ejerciciosGuardados.length > 0;
  const total = sugerenciasEjercicioRutina.childElementCount;
  sinSugerenciasRutina.hidden = total > 0;
  resultadoZonaRutina.textContent = zonaRutina || busqueda
    ? `${zonaRutina ? zonaRutina + ": " : ""}${total} ${total === 1 ? "ejercicio" : "ejercicios"}`
    : "";
}

function abrirSugerenciasRutina(abrir) {
  panelEjerciciosRutina.hidden = !abrir;
  selectorEjercicioRutina.setAttribute("aria-expanded", String(abrir));
  mostrarEjerciciosRutina.setAttribute("aria-expanded", String(abrir));
  if (!abrir) {
    sugerenciasEjercicioRutina.children[opcionActivaRutina]?.classList.remove("opcion-activa");
    opcionActivaRutina = -1;
    selectorEjercicioRutina.removeAttribute("aria-activedescendant");
  }
}

function elegirEjercicioRutina(etiqueta) {
  selectorEjercicioRutina.value = etiqueta;
  selectorEjercicioRutina.focus();
  abrirSugerenciasRutina(false);
}

selectorEjercicioRutina.addEventListener("click", () => {
  actualizarCatalogoRutina();
  abrirSugerenciasRutina(true);
});
selectorEjercicioRutina.addEventListener("input", () => {
  actualizarCatalogoRutina();
  abrirSugerenciasRutina(true);
});
mostrarEjerciciosRutina.addEventListener("click", () => {
  const abrir = panelEjerciciosRutina.hidden;
  selectorEjercicioRutina.focus();
  if (abrir) actualizarCatalogoRutina();
  abrirSugerenciasRutina(abrir);
});

selectorEjercicioRutina.addEventListener("keydown", (evento) => {
  if (evento.key === "Escape" && !panelEjerciciosRutina.hidden) {
    evento.preventDefault();
    abrirSugerenciasRutina(false);
  } else if (evento.key === "Enter" && !panelEjerciciosRutina.hidden) {
    evento.preventDefault();
    const opcion = sugerenciasEjercicioRutina.children[Math.max(0, opcionActivaRutina)];
    if (opcion) elegirEjercicioRutina(opcion.dataset.etiqueta);
  } else if (evento.key === "ArrowDown" || evento.key === "ArrowUp") {
    evento.preventDefault();
    if (panelEjerciciosRutina.hidden) {
      actualizarCatalogoRutina();
      abrirSugerenciasRutina(true);
    }
    const opciones = sugerenciasEjercicioRutina.children;
    if (!opciones.length) return;
    opciones[opcionActivaRutina]?.classList.remove("opcion-activa");
    opcionActivaRutina = evento.key === "ArrowDown"
      ? Math.min(opcionActivaRutina + 1, opciones.length - 1)
      : opcionActivaRutina < 0 ? opciones.length - 1 : Math.max(0, opcionActivaRutina - 1);
    const opcion = opciones[opcionActivaRutina];
    opcion.classList.add("opcion-activa");
    selectorEjercicioRutina.setAttribute("aria-activedescendant", opcion.id);
    opcion.scrollIntoView({ block: "nearest" });
  }
});

for (const evento of ["pointerdown", "focusin"]) {
  document.addEventListener(evento, (accion) => {
    if (!comboEjercicioRutina.contains(accion.target)) abrirSugerenciasRutina(false);
  });
}
dialogoRutinaSemanal.addEventListener("close", () => abrirSugerenciasRutina(false));

document.querySelector("#nuevo-ejercicio-desde-rutina").addEventListener("click", () => {
  abrirNuevoEjercicio((indice) => {
    const nuevo = ejerciciosGuardados[indice];
    selectorEjercicioRutina.value = "";
    if (!ejercicioCoincideConZona(nuevo, zonaRutina)) seleccionarZonaRutina("");
    actualizarCatalogoRutina();
    selectorEjercicioRutina.value = [...opcionesEjercicioRutina].find(([, ejercicio]) => ejercicio === nuevo)[0];
    estadoPlanificacion.textContent = "Ejercicio guardado en el catálogo. Marca los días para agregarlo a la rutina.";
    selectorEjercicioRutina.focus();
  });
});

for (const dia of diasRutina) dia.addEventListener("change", mostrarDiaRutina);

formularioPlanificacion.addEventListener("submit", (evento) => {
  evento.preventDefault();
  const ejercicio = opcionesEjercicioRutina.get(selectorEjercicioRutina.value);
  if (!ejercicio) {
    estadoPlanificacion.textContent = "Elige un ejercicio de las sugerencias del catálogo.";
    selectorEjercicioRutina.focus();
    return;
  }
  const datos = new FormData(formularioPlanificacion);
  const dias = datos.getAll("dias");
  if (!dias.length) {
    estadoPlanificacion.textContent = "Marca al menos un día.";
    formularioPlanificacion.querySelector('[name="dias"]').focus();
    return;
  }
  const series = datos.get("series");
  const repeticiones = datos.get("repeticiones");
  const peso = datos.get("peso");
  const descansoMinutos = datos.get("descansoMinutos");
  const descansoSegundos = datos.get("descansoSegundos");
  const indicacion = datos.get("indicacion").trim();
  for (const dia of dias) {
    agendaRutina[dia].push({
      ...ejercicio, idSeguimiento: crypto.randomUUID(), series, repeticiones, peso, descansoMinutos, descansoSegundos, indicacion,
    });
  }
  mostrarDiaRutina();
  formularioPlanificacion.reset();
  actualizarCatalogoRutina();
  estadoPlanificacion.textContent = `Ejercicio agregado a ${dias.length === 1 ? "1 día" : `${dias.length} días`}.`;
  selectorEjercicioRutina.focus();
});

formularioRutinaSemanal.addEventListener("submit", (evento) => {
  evento.preventDefault();
  guardarRutinaSemanal(agendaRutina, dialogoRutinaSemanal, errorRutinaSemanal);
});
