const dialogoRutinaSemanal = document.querySelector("#rutina-cliente");
const formularioRutinaSemanal = document.querySelector("#formulario-rutina-semanal");
const diasRutina = [...formularioRutinaSemanal.querySelectorAll('input[name="dia"]')];
const listaEjerciciosDia = document.querySelector("#ejercicios-del-dia");
const tituloDiaRutina = document.querySelector("#titulo-dia-rutina");
const campoTituloDia = document.querySelector("#nombre-dia-rutina");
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

const diasSemanaRutina = diasRutina.map((opcion) => ({ value: opcion.value, etiqueta: opcion.getAttribute("aria-label") }));
const copiarDiaRutina = document.querySelector("#copiar-dia-rutina");
const resumenEditorRutina = document.querySelector("#resumen-editor-rutina");
let ejercicioEnAjuste = null;
let versionInicialRutina = "";

let agendaRutina = {};
let titulosDiasRutina = {};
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

function detalleEjercicioDia(ejercicio) {
  const descanso = [
    ejercicio.descansoMinutos && `${ejercicio.descansoMinutos} min`,
    ejercicio.descansoSegundos && `${ejercicio.descansoSegundos} s`,
  ].filter(Boolean).join(" ");
  const tiempo = segundosPorSerie(ejercicio);
  const medida = tiempo ? textoSegundos(tiempo) : ejercicio.repeticiones;
  const trabajo = ejercicio.series && medida
    ? `${ejercicio.series} × ${medida}`
    : ejercicio.series ? `${ejercicio.series} series` : tiempo ? medida : medida && `${medida} repeticiones`;
  return [trabajo, ejercicio.peso, descanso && `descanso ${descanso}`, ejercicio.equipo].filter(Boolean).join(", ") || "Sin series ni repeticiones";
}

function diaElegidoRutina() {
  return diasRutina.find((opcion) => opcion.checked);
}

function actualizarResumenEditor() {
  let ejercicios = 0;
  let series = 0;
  for (const opcion of diasRutina) {
    const lista = agendaRutina[opcion.value];
    ejercicios += lista.length;
    series += lista.reduce((total, ejercicio) => total + (Number(ejercicio.series) || 0), 0);
    opcion.closest("label").querySelector("small").textContent = lista.length || "";
  }
  const dias = diasRutina.filter(({ value }) => agendaRutina[value].length).length;
  resumenEditorRutina.textContent = `${dias} ${dias === 1 ? "día" : "días"}, ${ejercicios} ${ejercicios === 1 ? "ejercicio" : "ejercicios"} y ${series} series por semana`;
}

const maximoSeriesDistintas = 20;

// Permite usar las mismas repeticiones en todas las series o elegirlas una por una.
function camposRepeticiones(entradaSeries, entradaUnica, alCambiar) {
  const etiquetaUnica = entradaUnica.closest("label");
  const grupo = document.createElement("div");
  grupo.className = "repeticiones-serie campo-ancho";
  const opcion = document.createElement("label");
  opcion.className = "opcion-repeticiones";
  const distintas = document.createElement("input");
  distintas.type = "checkbox";
  opcion.append(distintas, "Repeticiones distintas en cada serie");
  const casillas = document.createElement("div");
  casillas.className = "casillas-repeticiones";
  const aviso = document.createElement("p");
  aviso.setAttribute("role", "status");
  grupo.append(opcion, aviso, casillas);
  let valores = [];
  let activo = true;

  const totalSeries = () => Math.min(maximoSeriesDistintas, Math.max(0, Math.floor(Number(entradaSeries.value)) || 0));

  function pintar() {
    const total = totalSeries();
    grupo.hidden = !activo;
    etiquetaUnica.hidden = !activo || distintas.checked;
    // Un campo oculto no debe impedir que se guarde el formulario.
    entradaUnica.disabled = etiquetaUnica.hidden;
    aviso.textContent = distintas.checked && total < 2 ? "Indica 2 series o más para elegir las repeticiones de cada una." : "";
    if (!activo || !distintas.checked || total < 2) {
      casillas.replaceChildren();
      return;
    }
    while (valores.length < total) valores.push(valores.at(-1) ?? entradaUnica.value);
    casillas.replaceChildren(...valores.slice(0, total).map((valor, indice) => {
      const etiqueta = document.createElement("label");
      const entrada = document.createElement("input");
      entrada.type = "number";
      entrada.min = entrada.step = 1;
      entrada.required = true;
      entrada.value = valor;
      entrada.setAttribute("aria-label", `Repeticiones de la serie ${indice + 1}`);
      entrada.addEventListener("input", () => {
        valores[indice] = entrada.value;
        alCambiar?.(leer());
      });
      etiqueta.append(`Serie ${indice + 1}`, entrada);
      return etiqueta;
    }));
  }

  function leer() {
    if (!distintas.checked) return entradaUnica.value;
    const lista = valores.slice(0, totalSeries() || valores.length).map((valor) => /^[1-9]\d*$/.test(valor) ? valor : "");
    // Una casilla vacía toma el valor de la serie anterior o, si no hay, el primero disponible.
    let anterior = lista.find(Boolean);
    if (!anterior) return entradaUnica.value;
    const completas = lista.map((valor) => (anterior = valor || anterior));
    return completas.every((valor) => valor === completas[0]) ? completas[0] : completas.join("-");
  }

  function activar(valor) {
    activo = valor;
    pintar();
  }

  function fijar(repeticiones) {
    const lista = String(repeticiones ?? "").split("-");
    distintas.checked = lista.length > 1;
    valores = distintas.checked ? lista : [];
    entradaUnica.value = lista[0];
    pintar();
  }

  distintas.addEventListener("change", () => {
    if (distintas.checked && entradaUnica.value !== valores[0]) valores = [];
    if (!distintas.checked) entradaUnica.value = valores[0] ?? entradaUnica.value;
    pintar();
    alCambiar?.(leer());
  });
  entradaSeries.addEventListener("input", () => {
    if (!distintas.checked) return;
    pintar();
    alCambiar?.(leer());
  });
  etiquetaUnica.after(grupo);
  return { leer, fijar, activar };
}

// Cada ejercicio se mide por repeticiones o por tiempo.
function camposTrabajo(entradaSeries, entradaRepeticiones, nombre, alCambiar) {
  const avisar = () => alCambiar?.(leer());
  const repeticiones = camposRepeticiones(entradaSeries, entradaRepeticiones, avisar);
  const selector = document.createElement("fieldset");
  selector.className = "medida-ejercicio campo-ancho";
  const leyenda = document.createElement("legend");
  leyenda.textContent = "Cómo se mide";
  selector.append(leyenda);
  const [porRepeticiones, porTiempo] = ["Series y repeticiones", "Series y tiempo"].map((texto) => {
    const etiqueta = document.createElement("label");
    const opcion = document.createElement("input");
    opcion.type = "radio";
    opcion.name = nombre;
    const rotulo = document.createElement("span");
    rotulo.textContent = texto;
    etiqueta.append(opcion, rotulo);
    selector.append(etiqueta);
    return opcion;
  });
  const [minutos, segundos] = ["Tiempo por serie (min)", "Tiempo por serie (s)"].map((texto) => {
    const etiqueta = document.createElement("label");
    const entrada = document.createElement("input");
    entrada.type = "number";
    entrada.min = 0;
    entrada.step = 1;
    etiqueta.append(texto, entrada);
    entrada.addEventListener("input", () => {
      validar();
      avisar();
    });
    return entrada;
  });
  minutos.max = 180;
  segundos.max = 3600;
  entradaSeries.closest("label").before(selector);
  entradaRepeticiones.closest("label").before(minutos.closest("label"), segundos.closest("label"));

  const tiempo = () => ({ tiempoMinutos: minutos.value, tiempoSegundos: segundos.value });

  function validar() {
    segundos.setCustomValidity(porTiempo.checked && !segundosPorSerie(tiempo()) ? "Indica cuánto dura cada serie." : "");
  }

  function pintar() {
    repeticiones.activar(porRepeticiones.checked);
    for (const entrada of [minutos, segundos]) {
      entrada.closest("label").hidden = entrada.disabled = !porTiempo.checked;
    }
    validar();
  }

  function leer() {
    return porTiempo.checked
      ? { repeticiones: "", ...tiempo() }
      : { repeticiones: repeticiones.leer(), tiempoMinutos: undefined, tiempoSegundos: undefined };
  }

  function fijar(ejercicio) {
    porTiempo.checked = segundosPorSerie(ejercicio) > 0;
    porRepeticiones.checked = !porTiempo.checked;
    minutos.value = ejercicio.tiempoMinutos ?? "";
    segundos.value = ejercicio.tiempoSegundos ?? "";
    repeticiones.fijar(ejercicio.repeticiones);
    pintar();
  }

  for (const opcion of [porRepeticiones, porTiempo]) {
    opcion.addEventListener("change", () => {
      // Se propone un tiempo inicial que la entrenadora puede cambiar.
      if (porTiempo.checked && !segundosPorSerie(tiempo())) segundos.value = 30;
      pintar();
      avisar();
    });
  }
  return { leer, fijar };
}

const { series: seriesPlanificacion, repeticiones: repeticionesPlanificacion } = formularioPlanificacion.elements;
const trabajoPorAgregar = camposTrabajo(seriesPlanificacion, repeticionesPlanificacion, "medida");
// Se espera a que el navegador termine de vaciar el formulario.
formularioPlanificacion.addEventListener("reset", () => queueMicrotask(() => trabajoPorAgregar.fijar({})));
trabajoPorAgregar.fijar({});

// Los cambios se aplican al escribir y se guardan junto con la rutina.
function ajustesEjercicioDia(ejercicio, detalle, nota) {
  const grupo = document.createElement("div");
  grupo.className = "ajustes-ejercicio campos-cliente";
  const actualizar = () => {
    detalle.textContent = detalleEjercicioDia(ejercicio);
    nota.textContent = ejercicio.indicacion ?? "";
    actualizarResumenEditor();
  };
  grupo.addEventListener("keydown", (evento) => {
    if (evento.key === "Enter" && evento.target.localName === "input") evento.preventDefault();
  });
  const agregar = (texto, campo, control, clase) => {
    const etiqueta = document.createElement("label");
    if (clase) etiqueta.className = clase;
    control.value = ejercicio[campo] ?? "";
    control.addEventListener("input", () => {
      ejercicio[campo] = control.value;
      actualizar();
    });
    etiqueta.append(texto, control);
    grupo.append(etiqueta);
  };
  const numero = (minimo) => {
    const entrada = document.createElement("input");
    entrada.type = "number";
    entrada.min = minimo;
    entrada.step = 1;
    return entrada;
  };
  const series = numero(1);
  const repeticiones = numero(1);
  agregar("Series", "series", series);
  agregar("Repeticiones", "repeticiones", repeticiones);
  camposTrabajo(series, repeticiones, "medida-ajuste", (valores) => {
    Object.assign(ejercicio, valores);
    actualizar();
  }).fijar(ejercicio);
  const carga = document.createElement("select");
  carga.append(new Option("Sin definir", ""), ...["Liviano", "Cómodo", "Cómodo pesado", "Pesado"].map((nivel) => new Option(nivel)));
  agregar("Carga", "peso", carga);
  agregar("Descanso (min)", "descansoMinutos", numero(0));
  agregar("Descanso (s)", "descansoSegundos", numero(0));
  const indicacion = document.createElement("textarea");
  indicacion.rows = 2;
  indicacion.maxLength = 500;
  agregar("Indicación personalizada", "indicacion", indicacion, "campo-ancho");
  return grupo;
}

function mostrarDiaRutina() {
  const dia = diaElegidoRutina();
  const ejercicios = agendaRutina[dia.value];
  tituloDiaRutina.textContent = dia.getAttribute("aria-label");
  campoTituloDia.value = titulosDiasRutina[dia.value] ?? "";
  diaRutinaVacio.hidden = ejercicios.length > 0;
  listaEjerciciosDia.replaceChildren();
  copiarDiaRutina.closest("label").hidden = ejercicios.length === 0;
  copiarDiaRutina.replaceChildren(new Option("Elige un día", ""),
    ...diasSemanaRutina.filter(({ value }) => value !== dia.value).map(({ value, etiqueta }) => new Option(etiqueta, value)));
  actualizarResumenEditor();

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
    const detalle = document.createElement("p");
    detalle.className = "detalle-ejercicio-dia";
    detalle.textContent = detalleEjercicioDia(ejercicio);
    const nota = document.createElement("p");
    nota.className = "nota-ejercicio-dia";
    nota.textContent = ejercicio.indicacion ?? "";
    const acciones = document.createElement("div");
    acciones.className = "acciones-ficha";
    const abierto = ejercicioEnAjuste === ejercicio;
    const ajustar = botonEjercicioDia(abierto ? "Listo" : "Ajustar", `${abierto ? "Cerrar ajustes de" : "Ajustar"} ${ejercicio.nombre}`, "sesion ajustar-ejercicio", () => {
      ejercicioEnAjuste = abierto ? null : ejercicio;
      mostrarDiaRutina();
      const fila = listaEjerciciosDia.children[indice];
      (abierto ? fila.querySelector(".ajustar-ejercicio") : fila.querySelector(".ajustes-ejercicio input:checked")).focus();
    });
    ajustar.setAttribute("aria-expanded", String(abierto));
    acciones.append(ajustar);
    for (const [paso, simbolo, direccion] of [[-1, "↑", "arriba"], [1, "↓", "abajo"]]) {
      const destino = indice + paso;
      const mover = botonEjercicioDia(simbolo, `Mover ${ejercicio.nombre} hacia ${direccion}`, "icono-ficha", () => {
        [ejercicios[indice], ejercicios[destino]] = [ejercicios[destino], ejercicios[indice]];
        mostrarDiaRutina();
        const botones = listaEjerciciosDia.children[destino].querySelectorAll(".icono-ficha");
        const siguiente = botones[paso === -1 ? 0 : 1];
        (siguiente.disabled ? botones[paso === -1 ? 1 : 0] : siguiente).focus();
      });
      mover.title = `Mover hacia ${direccion}`;
      mover.disabled = destino < 0 || destino >= ejercicios.length;
      acciones.append(mover);
    }
    const quitar = botonEjercicioDia("🗑︎", `Quitar ${ejercicio.nombre} del día`, "icono-ficha icono-borrar quitar-ejercicio", () => {
      ejercicios.splice(indice, 1);
      mostrarDiaRutina();
      const fila = listaEjerciciosDia.children[Math.min(indice, ejercicios.length - 1)];
      (fila?.querySelector(".quitar-ejercicio") ?? dia).focus();
    });
    quitar.title = "Quitar del día";
    acciones.append(quitar);
    elemento.append(cabecera, detalle, nota);
    if (abierto) elemento.append(ajustesEjercicioDia(ejercicio, detalle, nota));
    elemento.append(acciones);
    listaEjerciciosDia.append(elemento);
  });
}

campoTituloDia.addEventListener("input", () => {
  titulosDiasRutina[diaElegidoRutina().value] = campoTituloDia.value;
});
campoTituloDia.addEventListener("keydown", (evento) => {
  if (evento.key === "Enter") evento.preventDefault();
});

function titulosDiasParaGuardar() {
  return Object.fromEntries(diasRutina.map(({ value }) => [value, (titulosDiasRutina[value] ?? "").trim()])
    .filter(([, titulo]) => titulo));
}

copiarDiaRutina.addEventListener("change", () => {
  const destino = copiarDiaRutina.value;
  if (!destino) return;
  // El título acompaña a la copia solo si el día de destino estaba libre.
  if (!agendaRutina[destino].length && !titulosDiasRutina[destino]?.trim()) {
    titulosDiasRutina[destino] = titulosDiasRutina[diaElegidoRutina().value] ?? "";
  }
  const copias = agendaRutina[diaElegidoRutina().value].map((ejercicio) => ({ ...ejercicio, idSeguimiento: crypto.randomUUID() }));
  agendaRutina[destino].push(...copias);
  diasRutina.find(({ value }) => value === destino).checked = true;
  elegirDiaRutina();
  errorRutinaSemanal.textContent = `${copias.length === 1 ? "1 ejercicio copiado" : `${copias.length} ejercicios copiados`} al ${tituloDiaRutina.textContent.toLowerCase()}.`;
});

function marcarDiaParaAgregar() {
  const elegido = diaElegidoRutina().value;
  for (const casilla of formularioPlanificacion.querySelectorAll('[name="dias"]')) casilla.checked = casilla.value === elegido;
}

function elegirDiaRutina() {
  ejercicioEnAjuste = null;
  errorRutinaSemanal.textContent = "";
  marcarDiaParaAgregar();
  mostrarDiaRutina();
}

function versionActualRutina() {
  return JSON.stringify([agendaRutina, titulosDiasParaGuardar(), tituloPlanRutina.value, semanasPlanRutina.value, inicioPlanRutina.value]);
}

function descartarCambiosRutina() {
  return versionActualRutina() === versionInicialRutina || window.confirm("Hay cambios sin guardar en esta rutina. ¿Quieres descartarlos?");
}

dialogoRutinaSemanal.addEventListener("cancel", (evento) => {
  if (evento.target === dialogoRutinaSemanal && !descartarCambiosRutina()) evento.preventDefault();
});

function abrirRutinaSemanal(nombre, rutina, titulosDias, guardar) {
  titulosDiasRutina = { ...titulosDias };
  agendaRutina = Object.fromEntries(diasRutina.map(({ value }) => {
    const ejercicios = rutina?.[value] ?? [];
    const claves = clavesEjerciciosRutina(value, ejercicios);
    return [value, ejercicios.map((ejercicio, indice) => ({ ...ejercicio, idSeguimiento: claves[indice] }))];
  }));
  guardarRutinaSemanal = guardar;
  (diasRutina.find(({ value }) => agendaRutina[value].length) ?? diasRutina[0]).checked = true;
  document.querySelector("#nombre-rutina-cliente").textContent = nombre;
  errorRutinaSemanal.textContent = "";
  formularioPlanificacion.reset();
  estadoPlanificacion.textContent = "";
  seleccionarZonaRutina("");
  elegirDiaRutina();
  versionInicialRutina = versionActualRutina();
  dialogoRutinaSemanal.showModal();
  dialogoRutinaSemanal.scrollTop = 0;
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

for (const dia of diasRutina) dia.addEventListener("change", elegirDiaRutina);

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
  const trabajo = trabajoPorAgregar.leer();
  const peso = datos.get("peso");
  const descansoMinutos = datos.get("descansoMinutos");
  const descansoSegundos = datos.get("descansoSegundos");
  const indicacion = datos.get("indicacion").trim();
  for (const dia of dias) {
    agendaRutina[dia].push({
      ...ejercicio, idSeguimiento: crypto.randomUUID(), series, ...trabajo, peso, descansoMinutos, descansoSegundos, indicacion,
    });
  }
  if (!dias.includes(diaElegidoRutina().value)) diasRutina.find(({ value }) => value === dias[0]).checked = true;
  formularioPlanificacion.reset();
  elegirDiaRutina();
  actualizarCatalogoRutina();
  estadoPlanificacion.textContent = `Ejercicio agregado a ${dias.length === 1 ? "1 día" : `${dias.length} días`}.`;
  selectorEjercicioRutina.focus();
});

formularioRutinaSemanal.addEventListener("submit", (evento) => {
  evento.preventDefault();
  guardarRutinaSemanal(agendaRutina, titulosDiasParaGuardar(), dialogoRutinaSemanal, errorRutinaSemanal);
});
