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
  rutinas.forEach((rutina, indice) => {
    const item = document.createElement("li");
    const titulo = document.createElement("strong");
    titulo.textContent = rutina.titulo;
    const detalle = document.createElement("p");
    detalle.textContent = [
      `Duración: ${duracionRutina(rutina.semanas)}`,
      `Inicio: ${fechaInicioRutina(rutina.inicio)}`,
      `Fin de rutina: ${fechaFinRutina(rutina.inicio, rutina.semanas)}`,
      rutina.enlaceRutina && hayEjerciciosEnRutina(rutina) ? "Disponible para el cliente" : "Borrador",
    ].join(" · ");
    const acciones = document.createElement("div");
    acciones.className = "acciones-dialogo";
    acciones.append(botonCliente("Editar semana", `Editar ${rutina.titulo}`, () => editarPlanRutina(indice)));
    if (hayEjerciciosEnRutina(rutina)) {
      acciones.append(
        botonCliente("Vista previa", `Ver ${rutina.titulo}`, () => verPlanRutina(indice)),
        botonCliente("Mandar mail", `Mandar mail con ${rutina.titulo}`, () => abrirCorreoRutina(fichaGestionRutinas, rutina)),
        botonCliente("WhatsApp", `Enviar ${rutina.titulo} por WhatsApp`, () => {
          estadoGestionRutinas.textContent = abrirWhatsAppRutina(fichaGestionRutinas, rutina);
        })
      );
    }
    const cabecera = document.createElement("div");
    cabecera.className = "titulo-seguimiento-rutina";
    cabecera.append(titulo);
    const estado = estadoFinRutina([rutina], hoy);
    if (estado) cabecera.append(luzFinRutina(estado));
    item.append(cabecera, detalle, acciones);
    listaGestionRutinas.append(item);
  });
}

function editarPlanRutina(indice) {
  const cliente = fichaGestionRutinas;
  const indiceClienteActual = indiceGestionRutinas;
  const rutinas = [...rutinasDeCliente(cliente)];
  const actual = rutinas[indice];
  tituloPlanRutina.value = actual?.titulo ?? `Rutina ${rutinas.length + 1}`;
  semanasPlanRutina.value = actual?.semanas ?? 1;
  inicioPlanRutina.value = actual?.inicio ?? "";
  actualizarFinPlanRutina();
  abrirRutinaSemanal(nombreCompleto(cliente), actual?.rutinaSemanal, (rutinaSemanal, dialogo, error) => {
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
      ...actual, titulo, semanas, inicio, rutinaSemanal, enlaceRutina: "",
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
