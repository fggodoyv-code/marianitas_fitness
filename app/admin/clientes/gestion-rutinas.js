const dialogoGestionRutinas = document.querySelector("#gestion-rutinas");
const nombreGestionRutinas = document.querySelector("#nombre-gestion-rutinas");
const listaGestionRutinas = document.querySelector("#lista-gestion-rutinas");
const estadoGestionRutinas = document.querySelector("#estado-gestion-rutinas");
const tituloPlanRutina = document.querySelector("#nombre-plan-rutina");
const semanasPlanRutina = document.querySelector("#semanas-plan-rutina");
const inicioPlanRutina = document.querySelector("#inicio-plan-rutina");
const finPlanRutina = document.querySelector("#fin-plan-rutina");

function actualizarFinPlanRutina() {
  finPlanRutina.textContent = `Fin de rutina: ${fechaFinRutina(inicioPlanRutina.value, semanasPlanRutina.value)}`;
}

inicioPlanRutina.addEventListener("input", actualizarFinPlanRutina);
semanasPlanRutina.addEventListener("input", actualizarFinPlanRutina);
const publicacionesEnCurso = new Set();
let fichaGestionRutinas;
let indiceGestionRutinas;

function abrirGestionRutinas(cliente, indice) {
  fichaGestionRutinas = cliente;
  indiceGestionRutinas = indice;
  nombreGestionRutinas.textContent = nombreCompleto(cliente);
  estadoGestionRutinas.textContent = "";
  mostrarGestionRutinas();
  dialogoGestionRutinas.showModal();
}

function mostrarGestionRutinas() {
  const rutinas = rutinasDeCliente(fichaGestionRutinas);
  listaGestionRutinas.replaceChildren();
  if (!rutinas.length) {
    const item = document.createElement("li");
    item.textContent = "Todavía no hay rutinas para este cliente.";
    listaGestionRutinas.append(item);
    return;
  }
  const hoy = fechaActualEnChile();
  const orden = ["vigente", "proxima", "sin-fecha", "borrador", "terminada"];
  const planes = rutinas.map((rutina, indice) => ({ rutina, indice, situacion: situacionRutina(rutina, hoy) }))
    .sort((a, b) => orden.indexOf(a.situacion.clave) - orden.indexOf(b.situacion.clave) ||
      (b.rutina.inicio ?? "").localeCompare(a.rutina.inicio ?? ""));
  for (const { rutina, indice, situacion } of planes) {
    const conEjercicios = hayEjerciciosEnRutina(rutina);
    const item = document.createElement("li");
    item.classList.toggle("rutina-terminada", situacion.clave === "terminada");
    const cabecera = document.createElement("div");
    cabecera.className = "cabecera-plan";
    const titulo = document.createElement("h3");
    titulo.textContent = rutina.titulo || "Rutina semanal";
    const publicada = document.createElement("span");
    publicada.className = "marca-publicacion";
    publicada.textContent = rutina.enlaceRutina && conEjercicios ? "Publicada" : "Sin publicar";
    publicada.classList.toggle("marca-publicada", Boolean(rutina.enlaceRutina && conEjercicios));
    cabecera.append(titulo, publicada);
    const fechas = document.createElement("p");
    fechas.textContent = situacion.fin
      ? `Del ${fechaInicioRutina(rutina.inicio)} al ${mostrarFechaRutina(situacion.fin)}, ${duracionRutina(rutina.semanas)}`
      : `Duración: ${duracionRutina(rutina.semanas)}`;
    item.append(cabecera, fechas);
    if (situacion.clave === "vigente") item.append(barraAvanceRutina(situacion));
    item.append(etiquetaSituacion(situacion), tiraSemanaRutina(rutina));

    const acciones = document.createElement("div");
    acciones.className = "acciones-dialogo";
    const editar = botonCliente("Editar", `Editar ${rutina.titulo}`, () => editarPlanRutina(indice));
    editar.className = "accion";
    acciones.append(editar);
    if (conEjercicios) {
      if (!rutina.enlaceRutina) {
        const publicar = botonCliente("Publicar", `Publicar ${rutina.titulo}`, () => publicarGuardada(indice));
        publicar.className = "sesion";
        acciones.append(publicar);
      }
      acciones.append(
        botonCliente("Vista previa", `Ver ${rutina.titulo}`, () => verPlanRutina(indice)),
        botonCliente("Copiar", `Copiar ${rutina.titulo}`, () => abrirCopiaRutina(rutina)),
        botonCliente("Mandar mail", `Mandar mail con ${rutina.titulo}`, () => abrirCorreoRutina(fichaGestionRutinas, rutina)),
        botonCliente("WhatsApp", `Enviar ${rutina.titulo} por WhatsApp`, () => {
          estadoGestionRutinas.textContent = abrirWhatsAppRutina(fichaGestionRutinas, rutina);
        }),
      );
    }
    const borrar = botonCliente("Borrar", `Borrar ${rutina.titulo}`, () => borrarPlanRutina(indice));
    borrar.classList.add("borrar-plan");
    acciones.append(borrar);
    item.append(acciones);
    listaGestionRutinas.append(item);
  }
}

function tiraSemanaRutina(rutina) {
  const lista = document.createElement("ul");
  lista.className = "tira-semana";
  for (const { value, etiqueta } of diasSemanaRutina) {
    const total = Array.isArray(rutina.rutinaSemanal?.[value]) ? rutina.rutinaSemanal[value].length : 0;
    const dia = document.createElement("li");
    dia.classList.toggle("dia-entrenamiento", total > 0);
    const nombre = document.createElement("span");
    nombre.textContent = etiqueta.slice(0, 2);
    const cantidad = document.createElement("strong");
    cantidad.textContent = total || "–";
    dia.append(nombre, cantidad);
    const nombreDia = nombreDiaConTitulo(value, etiqueta, rutina.titulosDias);
    dia.title = `${nombreDia}, ${total ? `${total} ${total === 1 ? "ejercicio" : "ejercicios"}` : "descanso"}`;
    dia.setAttribute("aria-label", dia.title);
    lista.append(dia);
  }
  return lista;
}

// Devuelve las fichas guardadas solo si la ficha abierta sigue al día.
function fichasParaCambiarPlan() {
  const registros = leerClientes();
  if (JSON.stringify(registros[indiceGestionRutinas]) === JSON.stringify(fichaGestionRutinas)) return registros;
  estadoGestionRutinas.textContent = "La ficha cambió. Cierra y vuelve a abrir sus rutinas.";
  return null;
}

function guardarFichasPlanes(registros) {
  escribirClientes(registros);
  clientes = registros;
  mostrarClientes();
}

function publicarGuardada(indice) {
  const registros = fichasParaCambiarPlan();
  if (!registros) return;
  const planes = rutinasDeCliente(fichaGestionRutinas).map((plan) => ({ ...plan }));
  planes[indice].idRutina ??= crypto.randomUUID();
  registros[indiceGestionRutinas] = { ...fichaGestionRutinas, rutinas: planes };
  guardarFichasPlanes(registros);
  fichaGestionRutinas = registros[indiceGestionRutinas];
  publicarPlanRutina(fichaGestionRutinas, planes[indice]);
}

async function borrarPlanRutina(indice) {
  const rutina = rutinasDeCliente(fichaGestionRutinas)[indice];
  if (publicacionesEnCurso.has(rutina.idRutina)) {
    estadoGestionRutinas.textContent = "Espera a que termine la publicación en curso.";
    return;
  }
  const aviso = rutina.numeroRutina
    ? "\n\nLa clienta dejará de verla y se borrarán los entrenamientos que registró en ella. No se puede deshacer."
    : "\n\nNo se puede deshacer.";
  if (!window.confirm(`¿Borrar «${rutina.titulo}»?${aviso}`) || !fichasParaCambiarPlan()) return;
  try {
    if (rutina.numeroRutina) {
      estadoGestionRutinas.textContent = "Borrando rutina…";
      await retirarSemanaRutina([rutina]);
    }
    const registros = fichasParaCambiarPlan();
    if (!registros) return;
    const planes = rutinasDeCliente(fichaGestionRutinas).filter((_, posicion) => posicion !== indice);
    registros[indiceGestionRutinas] = { ...fichaGestionRutinas, rutinas: planes };
    guardarFichasPlanes(registros);
    fichaGestionRutinas = registros[indiceGestionRutinas];
    estadoGestionRutinas.textContent = "Rutina borrada.";
    mostrarGestionRutinas();
    document.querySelector("#nueva-rutina-cliente").focus();
  } catch (error) {
    estadoGestionRutinas.textContent = error.message || "No se pudo borrar la rutina.";
  }
}

const dialogoCopiaRutina = document.querySelector("#copiar-rutina");
const formularioCopiaRutina = document.querySelector("#formulario-copiar-rutina");
let rutinaPorCopiar;

function inicioSugeridoCopia(rutina) {
  const hoy = fechaActualEnChile();
  const fin = calcularFinRutina(rutina.inicio, rutina.semanas);
  const inicio = new Date(Math.max(hoy, fin ? fin.getTime() + milisegundosDia : 0));
  inicio.setUTCDate(inicio.getUTCDate() + (8 - inicio.getUTCDay()) % 7);
  return inicio.toISOString().slice(0, 10);
}

function abrirCopiaRutina(rutina) {
  rutinaPorCopiar = rutina;
  const campos = formularioCopiaRutina.elements;
  campos.destino.replaceChildren(...clientes.map((cliente, indice) => new Option(nombreCompleto(cliente), indice)));
  campos.destino.value = indiceGestionRutinas;
  campos.titulo.value = `${rutina.titulo} (copia)`.slice(0, 80);
  campos.inicio.value = inicioSugeridoCopia(rutina);
  document.querySelector("#error-copiar-rutina").textContent = "";
  dialogoCopiaRutina.showModal();
}

document.querySelector("#cerrar-copiar-rutina").addEventListener("click", () => dialogoCopiaRutina.close());
formularioCopiaRutina.addEventListener("submit", (evento) => {
  evento.preventDefault();
  const { destino, titulo, inicio } = formularioCopiaRutina.elements;
  const indice = Number(destino.value);
  const registros = leerClientes();
  if (JSON.stringify(registros[indice]) !== JSON.stringify(clientes[indice])) {
    document.querySelector("#error-copiar-rutina").textContent = "Las fichas cambiaron. Cierra esta ventana y vuelve a intentarlo.";
    return;
  }
  const rutinaSemanal = Object.fromEntries(Object.entries(rutinaPorCopiar.rutinaSemanal).map(([dia, ejercicios]) =>
    [dia, ejercicios.map((ejercicio) => ({ ...ejercicio, idSeguimiento: crypto.randomUUID() }))]));
  const copia = {
    titulo: titulo.value.trim() || "Rutina semanal", semanas: rutinaPorCopiar.semanas ?? 1, inicio: inicio.value,
    rutinaSemanal, titulosDias: { ...rutinaPorCopiar.titulosDias }, idRutina: crypto.randomUUID(), enlaceRutina: "",
  };
  registros[indice] = { ...registros[indice], rutinas: [...rutinasDeCliente(registros[indice]), copia] };
  try {
    guardarFichasPlanes(registros);
  } catch {
    document.querySelector("#error-copiar-rutina").textContent = "No se pudo guardar la copia en este navegador.";
    return;
  }
  dialogoCopiaRutina.close();
  dialogoGestionRutinas.close();
  abrirGestionRutinas(clientes[indice], indice);
  estadoGestionRutinas.textContent = "Copia creada. Revísala y pulsa Publicar cuando esté lista.";
});

function editarPlanRutina(indice) {
  const cliente = fichaGestionRutinas;
  const indiceClienteActual = indiceGestionRutinas;
  const rutinas = [...rutinasDeCliente(cliente)];
  const actual = rutinas[indice];
  tituloPlanRutina.value = actual?.titulo ?? `Rutina ${rutinas.length + 1}`;
  semanasPlanRutina.value = actual?.semanas ?? 1;
  inicioPlanRutina.value = actual?.inicio ?? "";
  actualizarFinPlanRutina();
  abrirRutinaSemanal(nombreCompleto(cliente), actual?.rutinaSemanal, actual?.titulosDias, (rutinaSemanal, titulosDias, dialogo, error) => {
    const titulo = tituloPlanRutina.value.trim();
    const semanas = Number(semanasPlanRutina.value);
    const inicio = inicioPlanRutina.value;
    if (!titulo || !Number.isSafeInteger(semanas) || semanas < 1) {
      error.textContent = "Ingresa un nombre y una duración de al menos una semana.";
      return;
    }
    if (fechaInicioRutina(inicio) === "Sin definir") {
      error.textContent = "Selecciona una fecha de inicio válida.";
      inicioPlanRutina.focus();
      return;
    }
    const rutina = {
      ...actual, titulo, semanas, inicio, rutinaSemanal, titulosDias, enlaceRutina: "",
      idRutina: actual?.idRutina ?? crypto.randomUUID(),
    };
    rutinas[indice] = rutina;
    indiceCliente = indiceClienteActual;
    clienteEnEdicion = cliente;
    const guardada = guardarCliente({ rutinas }, dialogo, error, "Rutina semanal guardada.");
    if (!guardada) return;
    fichaGestionRutinas = guardada;
    estadoGestionRutinas.textContent = "Rutina guardada.";
    mostrarGestionRutinas();
    if (rutina.numeroRutina || hayEjerciciosEnRutina(rutina)) publicarPlanRutina(guardada, rutina);
  });
}

async function publicarPlanRutina(cliente, rutina) {
  const correo = valorFicha(cliente, "correo")?.trim().toLowerCase();
  if (!correo || !correo.includes("@")) {
    estadoGestionRutinas.textContent = "Agrega un correo válido a la ficha. Luego vuelve a guardar la rutina para publicarla.";
    return;
  }
  if (publicacionesEnCurso.has(rutina.idRutina)) {
    estadoGestionRutinas.textContent = "Hay una publicación en curso. Cuando termine, vuelve a guardar la última versión.";
    return;
  }
  publicacionesEnCurso.add(rutina.idRutina);
  estadoGestionRutinas.textContent = "Publicando rutina privada…";
  try {
    const numero = await publicarSemanaRutina({ ...cliente, ...rutina, correo });
    const registros = leerClientes();
    const indice = registros.findIndex((ficha) => rutinasDeCliente(ficha).some((plan) => plan.idRutina === rutina.idRutina));
    if (indice < 0) {
      await retirarSemanaRutina([{ idRutina: rutina.idRutina }]);
      return;
    }
    const vigente = registros[indice];
    const planes = rutinasDeCliente(vigente);
    const plan = planes.find((item) => item.idRutina === rutina.idRutina);
    const alDia = JSON.stringify(plan.rutinaSemanal) === JSON.stringify(rutina.rutinaSemanal) &&
      JSON.stringify(plan.titulosDias) === JSON.stringify(rutina.titulosDias) &&
      plan.titulo === rutina.titulo && plan.semanas === rutina.semanas && plan.inicio === rutina.inicio &&
      valorFicha(vigente, "correo")?.trim().toLowerCase() === correo;
    plan.numeroRutina = numero;
    plan.enlaceRutina = alDia && hayEjerciciosEnRutina(plan) ? enlaceRutinaEnLinea(numero) : "";
    vigente.rutinas = planes;
    escribirClientes(registros);
    clientes = registros;
    mostrarClientes();
    if (dialogoGestionRutinas.open && rutinasDeCliente(fichaGestionRutinas).some((item) => item.idRutina === rutina.idRutina)) {
      fichaGestionRutinas = vigente;
      indiceGestionRutinas = indice;
      estadoGestionRutinas.textContent = alDia ? "Rutina actualizada." : "La rutina cambió. Vuelve a guardarla para publicar la última versión.";
      mostrarGestionRutinas();
    }
  } catch (error) {
    estadoGestionRutinas.textContent = `La rutina quedó guardada en este navegador. ${error.message}`;
  } finally {
    publicacionesEnCurso.delete(rutina.idRutina);
  }
}

function verPlanRutina(indice) {
  const cliente = fichaGestionRutinas;
  const registros = leerClientes();
  if (JSON.stringify(registros[indiceGestionRutinas]) !== JSON.stringify(cliente)) {
    estadoGestionRutinas.textContent = "La ficha cambió. Cierra y vuelve a abrir sus rutinas.";
    return;
  }
  const planes = rutinasDeCliente(cliente);
  const plan = planes[indice];
  if (!plan.idRutina) {
    plan.idRutina = crypto.randomUUID();
    registros[indiceGestionRutinas] = { ...cliente, rutinas: planes };
    escribirClientes(registros);
  }
  const url = new URL("rutina-cliente.html", location.href);
  url.searchParams.set("rutina", plan.idRutina);
  location.assign(url.href);
}

document.querySelector("#nueva-rutina-cliente").addEventListener("click", () => {
  editarPlanRutina(rutinasDeCliente(fichaGestionRutinas).length);
});
