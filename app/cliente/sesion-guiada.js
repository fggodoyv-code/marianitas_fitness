const panelComenzarRutina = document.querySelector("#panel-comenzar-rutina");
const botonComenzarRutina = document.querySelector("#comenzar-rutina");
const avisoComenzarRutina = document.querySelector("#aviso-comenzar-rutina");
const dialogoSesion = document.querySelector("#sesion-guiada");
const tituloSesion = document.querySelector("#titulo-sesion-guiada");
const relojSesion = document.querySelector("#reloj-sesion");
const avanceSesion = document.querySelector("#avance-sesion");
const pasoSerieSesion = document.querySelector("#paso-serie-sesion");
const pasoDescansoSesion = document.querySelector("#paso-descanso-sesion");
const formularioSerieSesion = document.querySelector("#formulario-serie-sesion");
const formularioCierreSesion = document.querySelector("#formulario-cierre-sesion");
const listaEjerciciosSesion = document.querySelector("#lista-ejercicios-sesion");
const estadoSesion = document.querySelector("#estado-sesion-guiada");
const prefijoSesion = "marianitas_fitness.sesion:";
let sesionGuiada;
let intervaloSesion;
let bloqueoPantallaSesion;
let enviandoSesion;
let ultimaCuentaDescanso;
let ultimaCuentaReanudar;
const pasoTrabajoSesion = document.querySelector("#paso-trabajo-sesion");
const botonPausarTrabajo = document.querySelector("#pausar-trabajo");
const botonTerminarTrabajo = document.querySelector("#terminar-trabajo");
const botonSumarDescanso = document.querySelector("#sumar-descanso");
const botonPausarDescanso = document.querySelector("#pausar-descanso");

function claveSesion({ usuario, rutina, fecha, dia }) {
  return `${prefijoSesion}${usuario}:${rutina}:${fecha}:${dia}`;
}

function leerSesionGuardada(clave) {
  try {
    return JSON.parse(localStorage.getItem(clave));
  } catch {
    return null;
  }
}

function guardarSesion(datos) {
  try {
    localStorage.setItem(claveSesion(datos), JSON.stringify(datos));
  } catch {
    // La sesión continúa abierta aunque el navegador no permita guardar una copia.
  }
}

function fechaHoySesion() {
  return fechaActualEnChile().toISOString().slice(0, 10);
}

function seriesPorEnviar(datos) {
  return Object.values(datos.series).flat().filter((serie) => !serie.enviada).length;
}

async function enviarSerieSesion(servicio, datos, clave, serie, reintento) {
  const fila = {
    usuario: datos.usuario, rutina: datos.rutina, fecha: datos.fecha, ejercicio: clave, numero_serie: serie.numero_serie,
    series: 1, repeticiones: serie.repeticiones ?? null, segundos: serie.segundos ?? null, peso_kg: serie.peso_kg, carga_indicada: serie.carga_indicada,
  };
  for (let intento = 0; intento < 20; intento += 1) {
    const { error } = await servicio.from("registros_entrenamiento").insert(fila);
    if (!error) break;
    if (error.code !== "23505") throw error;
    // El número ya existe: puede ser este mismo envío repetido o una serie anotada desde otro lugar.
    const { data, error: errorLectura } = await servicio.from("registros_entrenamiento").select("repeticiones,segundos,peso_kg")
      .eq("usuario", fila.usuario).eq("rutina", fila.rutina).eq("fecha", fila.fecha).eq("ejercicio", clave)
      .eq("numero_serie", fila.numero_serie).maybeSingle();
    if (errorLectura) throw errorLectura;
    if (reintento && data && data.repeticiones === fila.repeticiones && data.segundos === fila.segundos && Number(data.peso_kg) === fila.peso_kg) break;
    fila.numero_serie += 1;
    serie.numero_serie = fila.numero_serie;
  }
  serie.enviada = true;
}

// Envía lo pendiente en orden. Devuelve true cuando todo quedó en Supabase.
async function enviarSesion(servicio, datos) {
  try {
    for (const [clave, series] of Object.entries(datos.series)) {
      for (const serie of series) {
        if (serie.enviada) continue;
        const reintento = Boolean(serie.intentada);
        serie.intentada = true;
        guardarSesion(datos);
        await enviarSerieSesion(servicio, datos, clave, serie, reintento);
        guardarSesion(datos);
      }
    }
    if (datos.cierre) {
      const { error } = await servicio.from("sesiones_entrenamiento").insert({
        usuario: datos.usuario, rutina: datos.rutina, fecha: datos.fecha, dia: datos.dia, ...datos.cierre,
      });
      if (error && error.code !== "23505") throw error;
    }
    return true;
  } catch {
    guardarSesion(datos);
    return false;
  }
}

async function sincronizarSesionAbierta() {
  if (!sesionGuiada) return false;
  const { datos, contexto } = sesionGuiada;
  while (enviandoSesion) await enviandoSesion;
  enviandoSesion = enviarSesion(contexto.servicio, datos);
  const completo = await enviandoSesion;
  enviandoSesion = undefined;
  if (sesionGuiada?.datos === datos && !datos.cierre) {
    const faltan = seriesPorEnviar(datos);
    estadoSesion.textContent = faltan
      ? `Sin conexión. ${faltan === 1 ? "1 serie quedó guardada" : `${faltan} series quedaron guardadas`} en este equipo y se enviará${faltan === 1 ? "" : "n"} después.`
      : "";
  }
  return completo;
}

// Al volver a la página se envían los entrenamientos que quedaron pendientes.
async function enviarSesionesPendientes(contexto) {
  const inicio = `${prefijoSesion}${contexto.usuario}:${contexto.numero}:`;
  const claves = Object.keys(localStorage).filter((clave) => clave.startsWith(inicio));
  let enviadas = 0;
  for (const clave of claves) {
    const datos = leerSesionGuardada(clave);
    if (!datos || sesionGuiada?.datos.fecha === datos.fecha && sesionGuiada?.datos.dia === datos.dia) continue;
    if (!datos.cierre && datos.fecha === fechaHoySesion()) continue;
    if (await enviarSesion(contexto.servicio, datos)) {
      localStorage.removeItem(clave);
      enviadas += 1;
    }
  }
  return enviadas;
}

function prepararBotonSesion(contexto, dia, nombreDia, ejercicios, nombreConTitulo) {
  panelComenzarRutina.hidden = !contexto || !ejercicios.length;
  if (panelComenzarRutina.hidden) return;
  const guardada = leerSesionGuardada(claveSesion({ usuario: contexto.usuario, rutina: contexto.numero, fecha: fechaHoySesion(), dia }));
  const continua = guardada && !guardada.cierre;
  botonComenzarRutina.textContent = continua ? "Continuar rutina" : "Comenzar rutina";
  avisoComenzarRutina.textContent = continua
    ? "Tienes un entrenamiento abierto. Sigue donde lo dejaste."
    : `Te guiamos serie por serie en tu rutina del ${nombreDia.toLowerCase()}. Se registra con la fecha de hoy.`;
  botonComenzarRutina.onclick = () => abrirSesionGuiada(contexto, dia, nombreConTitulo, ejercicios);
}

async function abrirSesionGuiada(contexto, dia, nombreDia, ejercicios) {
  if (botonComenzarRutina.disabled) return;
  prepararSonidoDescanso();
  botonComenzarRutina.disabled = true;
  const fecha = fechaHoySesion();
  const claves = clavesEjerciciosRutina(dia, ejercicios);
  const base = { usuario: contexto.usuario, rutina: contexto.numero, fecha, dia };
  try {
    let datos = leerSesionGuardada(claveSesion(base));
    if (datos?.cierre) {
      if (!await enviarSesion(contexto.servicio, datos)) {
        avisoComenzarRutina.textContent = "Tu entrenamiento anterior todavía no se envía. Revisa tu conexión y vuelve a intentarlo.";
        return;
      }
      localStorage.removeItem(claveSesion(base));
      datos = null;
    }
    const { data, error } = await contexto.servicio.from("registros_entrenamiento")
      .select("ejercicio,fecha,numero_serie,repeticiones,segundos,peso_kg").eq("usuario", contexto.usuario).eq("rutina", contexto.numero)
      .order("fecha", { ascending: false }).order("numero_serie").limit(300);
    if (error && !datos) throw error;
    const registros = data ?? [];
    datos ??= { ...base, id: crypto.randomUUID(), inicio: Date.now(), actual: 0, series: {}, previas: {}, descanso: null };
    for (const clave of claves) {
      datos.series[clave] ??= [];
      if (error) continue;
      // Las series de hoy anotadas fuera del modo guiado también cuentan.
      datos.previas[clave] = registros.filter((fila) => fila.ejercicio === clave && fila.fecha === fecha &&
        !datos.series[clave].some((serie) => serie.numero_serie === fila.numero_serie)).map(({ numero_serie, repeticiones, segundos, peso_kg }) =>
        ({ numero_serie, repeticiones, segundos, peso_kg: Number(peso_kg) }));
    }
    const ultimas = new Map();
    for (const fila of registros) {
      if (fila.fecha === fecha) continue;
      const anteriores = ultimas.get(fila.ejercicio);
      if (!anteriores) ultimas.set(fila.ejercicio, [fila]);
      else if (anteriores[0].fecha === fila.fecha) anteriores.push(fila);
    }
    datos.actual = Math.min(datos.actual, ejercicios.length - 1);
    sesionGuiada = { contexto, datos, ejercicios, claves, nombreDia, ultimas };
    if (seriesHechasSesion(datos.actual).length >= seriesPlanificadas(ejercicios[datos.actual])) datos.actual = siguienteEjercicioSesion() ?? datos.actual;
    guardarSesion(datos);
    tituloSesion.textContent = nombreDia;
    formularioCierreSesion.reset();
    estadoSesion.textContent = "";
    pintarSesionGuiada();
    dialogoSesion.showModal();
    clearInterval(intervaloSesion);
    intervaloSesion = setInterval(actualizarRelojSesion, 100);
    mantenerPantallaSesion();
    if (seriesPorEnviar(datos)) sincronizarSesionAbierta();
  } catch {
    avisoComenzarRutina.textContent = "No se pudo comenzar. Revisa tu conexión y vuelve a intentarlo.";
  } finally {
    botonComenzarRutina.disabled = false;
  }
}

async function mantenerPantallaSesion() {
  try {
    bloqueoPantallaSesion = await navigator.wakeLock?.request("screen");
  } catch {
    // El entrenamiento funciona aunque la pantalla se apague.
  }
}

function seriesPlanificadas(ejercicio) {
  return Math.max(1, Number(ejercicio.series) || 1);
}

function seriesHechasSesion(indice) {
  const { datos, claves } = sesionGuiada;
  return [...(datos.previas[claves[indice]] ?? []), ...datos.series[claves[indice]]].sort((a, b) => a.numero_serie - b.numero_serie);
}

function ejercicioCompleto(indice) {
  return seriesHechasSesion(indice).length >= seriesPlanificadas(sesionGuiada.ejercicios[indice]);
}

// Busca hacia adelante y luego vuelve a los que quedaron pendientes.
function siguienteEjercicioSesion() {
  const { datos, ejercicios } = sesionGuiada;
  for (let paso = 1; paso <= ejercicios.length; paso += 1) {
    const indice = (datos.actual + paso) % ejercicios.length;
    if (!ejercicioCompleto(indice)) return indice;
  }
  return null;
}

function minutosYSegundos(segundos) {
  const total = Math.max(0, Math.floor(segundos));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

function descansoPlanificado(ejercicio) {
  return (Number(ejercicio.descansoMinutos) || 0) * 60 + (Number(ejercicio.descansoSegundos) || 0);
}

const etiquetasPausa = { pausar: "Pausar", reanudar: "Reanudar", cancelar: "Cancelar" };

// El reloj se actualiza varias veces por segundo: solo se toca el botón cuando cambia.
function pintarBotonPausa(boton, estado) {
  if (boton.dataset.estado === estado) return;
  boton.dataset.estado = estado;
  boton.setAttribute("aria-label", etiquetasPausa[estado]);
}

function mostrarPasoSesion(paso) {
  pasoSerieSesion.hidden = paso !== "serie";
  pasoTrabajoSesion.hidden = paso !== "trabajo";
  pasoDescansoSesion.hidden = paso !== "descanso";
  formularioCierreSesion.hidden = paso !== "cierre";
  document.querySelector("#cambiar-ejercicio-sesion").hidden = paso === "cierre";
  document.querySelector("#terminar-sesion").hidden = paso === "cierre";
}

function pintarSesionGuiada() {
  const { datos, ejercicios, claves, ultimas } = sesionGuiada;
  const ejercicio = ejercicios[datos.actual];
  const hechas = seriesHechasSesion(datos.actual);
  const planificadas = seriesPlanificadas(ejercicio);
  const totalPlan = ejercicios.reduce((suma, item) => suma + seriesPlanificadas(item), 0);
  const totalHechas = ejercicios.reduce((suma, item, indice) => suma + Math.min(seriesHechasSesion(indice).length, seriesPlanificadas(item)), 0);
  avanceSesion.max = totalPlan;
  avanceSesion.value = totalHechas;
  document.querySelector("#texto-avance-sesion").textContent = `${totalHechas} de ${totalPlan} series`;

  document.querySelector("#posicion-ejercicio-sesion").textContent = `Ejercicio ${datos.actual + 1} de ${ejercicios.length}`;
  document.querySelector("#nombre-ejercicio-sesion").textContent = ejercicio.nombre;
  document.querySelector("#numero-serie-sesion").textContent = hechas.length < planificadas
    ? `Serie ${hechas.length + 1} de ${planificadas}` : `Serie extra (${hechas.length + 1})`;
  const varian = repeticionesVarian(ejercicio);
  const repeticiones = repeticionesDeSerie(ejercicio, hechas.length);
  const tiempo = segundosPorSerie(ejercicio);
  const objetivo = [tiempo ? textoSegundos(tiempo) : repeticiones && `${repeticiones} repeticiones`, ejercicio.peso && `carga ${ejercicio.peso.toLowerCase()}`].filter(Boolean).join(", ");
  document.querySelector("#objetivo-serie-sesion").textContent = objetivo ? `Objetivo: ${objetivo}` : "";
  const anteriores = ultimas.get(claves[datos.actual]);
  // Si las repeticiones cambian, se compara con la misma serie de la vez anterior.
  const ultima = (varian && anteriores?.[hechas.length]) || anteriores?.at(-1);
  document.querySelector("#ultima-vez-sesion").textContent = ultima
    ? `La última vez: ${ultima.segundos ? textoSerieTiempo(ultima) : `${ultima.repeticiones} repeticiones con ${numeroSesion(ultima.peso_kg)} kg`}` : "";
  const indicaciones = document.querySelector("#indicaciones-sesion");
  indicaciones.replaceChildren(...[ejercicio.indicacion, ejercicio.notas].filter(Boolean).map((texto) => textoRutina("p", texto)));
  indicaciones.closest("details").hidden = !indicaciones.childElementCount;

  const referencia = hechas.at(-1) ?? ultima;
  // En una serie por tiempo, el cronómetro reemplaza a las repeticiones.
  const campoRepeticiones = formularioSerieSesion.elements.repeticiones;
  campoRepeticiones.closest(".campo-serie").hidden = campoRepeticiones.disabled = tiempo > 0;
  formularioSerieSesion.querySelector('[type="submit"]').textContent = tiempo ? `Comenzar ${textoSegundos(tiempo)}` : "Serie lista";
  campoRepeticiones.value = (varian ? repeticiones : hechas.at(-1)?.repeticiones ?? ejercicio.repeticiones) ?? ultima?.repeticiones ?? "";
  formularioSerieSesion.elements.peso.value = referencia ? Number(referencia.peso_kg) : tiempo || /peso corporal/i.test(ejercicio.equipo ?? "") ? 0 : "";
  document.querySelector("#series-hechas-sesion").replaceChildren(...hechas.map((serie, indice) =>
    textoRutina("li", `Serie ${indice + 1}: ${serie.segundos ? textoSerieTiempo(serie) : `${serie.repeticiones} × ${numeroSesion(serie.peso_kg)} kg`}`)));
  pintarListaEjerciciosSesion();
  mostrarPasoSesion(sesionGuiada.trabajo ? "trabajo" : datos.descanso ? "descanso" : "serie");
  if (datos.descanso) pintarDescansoSesion();
  actualizarRelojSesion();
}

function numeroSesion(valor) {
  return new Intl.NumberFormat("es-CL", { maximumFractionDigits: 2 }).format(valor);
}

function textoSerieTiempo({ segundos, peso_kg }) {
  return textoSegundos(segundos) + (Number(peso_kg) ? ` con ${numeroSesion(peso_kg)} kg` : "");
}

function pintarListaEjerciciosSesion() {
  const { datos, ejercicios } = sesionGuiada;
  listaEjerciciosSesion.replaceChildren(...ejercicios.map((ejercicio, indice) => {
    const fila = document.createElement("li");
    const boton = document.createElement("button");
    boton.type = "button";
    boton.className = "opcion-ejercicio-sesion";
    if (indice === datos.actual) boton.setAttribute("aria-current", "step");
    boton.append(textoRutina("span", ejercicio.nombre),
      textoRutina("small", ejercicioCompleto(indice) ? "Completo" : `${seriesHechasSesion(indice).length} de ${seriesPlanificadas(ejercicio)}`));
    boton.addEventListener("click", () => irAEjercicioSesion(indice));
    fila.append(boton);
    return fila;
  }));
}

function irAEjercicioSesion(indice) {
  sesionGuiada.datos.actual = indice;
  sesionGuiada.datos.descanso = null;
  sesionGuiada.trabajo = null;
  guardarSesion(sesionGuiada.datos);
  document.querySelector("#cambiar-ejercicio-sesion").open = false;
  pintarSesionGuiada();
  document.querySelector("#nombre-ejercicio-sesion").focus();
}

function pintarDescansoSesion() {
  const { datos, ejercicios } = sesionGuiada;
  const siguiente = ejercicios[datos.descanso.siguiente];
  const hechas = seriesHechasSesion(datos.descanso.siguiente).length;
  const tiempo = segundosPorSerie(siguiente);
  const objetivo = tiempo ? `, ${textoSegundos(tiempo)}` : repeticionesVarian(siguiente) ? `, ${repeticionesDeSerie(siguiente, hechas)} repeticiones` : "";
  document.querySelector("#sigue-sesion").textContent =
    `Sigue: ${siguiente.nombre}, serie ${hechas + 1} de ${Math.max(hechas + 1, seriesPlanificadas(siguiente))}${objetivo}`;
  document.querySelector("#sumar-descanso").hidden = !datos.descanso.hasta;
}

// Cronómetro de una serie por tiempo. Vive solo mientras la sesión está abierta.
function comenzarTrabajo(segundos, peso) {
  sesionGuiada.trabajo = { segundos, peso, restante: segundos * 1000, empieza: Date.now() + 3000, comenzado: false };
  document.querySelector("#nombre-trabajo-sesion").textContent = sesionGuiada.ejercicios[sesionGuiada.datos.actual].nombre;
  document.querySelector("#serie-trabajo-sesion").textContent = document.querySelector("#numero-serie-sesion").textContent;
  mostrarPasoSesion("trabajo");
  actualizarTrabajoSesion();
  botonPausarTrabajo.focus();
}

function restanteTrabajo({ restante, empieza }) {
  return empieza === null ? restante : restante - Math.max(0, Date.now() - empieza);
}

function actualizarTrabajoSesion() {
  const { trabajo } = sesionGuiada;
  const preparacion = trabajo.empieza === null ? 0 : Math.ceil((trabajo.empieza - Date.now()) / 1000);
  const falta = Math.ceil(restanteTrabajo(trabajo) / 1000);
  const cuenta = preparacion > 0 ? preparacion : falta;
  const mensaje = document.querySelector("#mensaje-trabajo");
  const texto = preparacion > 0 ? trabajo.comenzado ? "Reanudando en" : "Prepárate" : trabajo.empieza === null ? "Serie en pausa" : "¡Vamos!";
  if (mensaje.textContent !== texto) mensaje.textContent = texto;
  document.querySelector("#reloj-trabajo").textContent = preparacion > 0 ? preparacion : minutosYSegundos(falta);
  // Antes de comenzar se puede cancelar; después, el botón solo pausa o reanuda.
  pintarBotonPausa(botonPausarTrabajo, !trabajo.comenzado && preparacion > 0 ? "cancelar" : trabajo.empieza === null ? "reanudar" : "pausar");
  botonTerminarTrabajo.disabled = !trabajo.comenzado || preparacion > 0;
  if (trabajo.empieza === null) return;
  if (preparacion <= 0 && !trabajo.corriendo) {
    trabajo.comenzado = trabajo.corriendo = true;
    trabajo.ultimaCuenta = undefined;
    botonTerminarTrabajo.disabled = false;
    if (falta > 0) sonarReanudar();
  }
  if (cuenta !== trabajo.ultimaCuenta) {
    if (preparacion > 0) sonarCuentaReanudar();
    else if (falta > 0 && falta <= segundosAvisoFinal && falta < trabajo.segundos) sonarCuentaDescanso();
  }
  trabajo.ultimaCuenta = cuenta;
  if (preparacion <= 0 && falta <= 0) {
    sonarFinDescanso();
    navigator.vibrate?.([200, 100, 200]);
    registrarSerieSesion({ segundos: trabajo.segundos, peso_kg: trabajo.peso });
  }
}

botonPausarTrabajo.addEventListener("click", () => {
  const { trabajo } = sesionGuiada;
  prepararSonidoDescanso();
  if (trabajo.empieza === null) {
    trabajo.empieza = Date.now() + 3000;
  } else if (!trabajo.comenzado) {
    // Cancelar la preparación vuelve a la serie sin registrar nada.
    sesionGuiada.trabajo = null;
    pintarSesionGuiada();
    return;
  } else {
    trabajo.restante = restanteTrabajo(trabajo);
    trabajo.empieza = null;
  }
  trabajo.corriendo = false;
  trabajo.ultimaCuenta = undefined;
  actualizarTrabajoSesion();
});

// Al terminar antes se registra solo el tiempo que alcanzó a hacer.
botonTerminarTrabajo.addEventListener("click", () => {
  const { trabajo } = sesionGuiada;
  prepararSonidoDescanso();
  const hechos = Math.min(trabajo.segundos, Math.floor(trabajo.segundos - restanteTrabajo(trabajo) / 1000));
  if (hechos >= 1) {
    registrarSerieSesion({ segundos: hechos, peso_kg: trabajo.peso });
    return;
  }
  sesionGuiada.trabajo = null;
  pintarSesionGuiada();
});

// Cuenta 3, 2, 1 antes de reanudar. Devuelve true mientras la cuenta sigue.
function contarParaReanudar(datos) {
  const { descanso } = datos;
  const falta = Math.ceil((descanso.reanuda - Date.now()) / 1000);
  if (falta > 0) {
    document.querySelector("#reloj-descanso").textContent = falta;
    const mensaje = document.querySelector("#mensaje-descanso");
    if (mensaje.textContent !== "Reanudando en") mensaje.textContent = "Reanudando en";
    botonPausarDescanso.hidden = false;
    pintarBotonPausa(botonPausarDescanso, "pausar");
    botonSumarDescanso.disabled = true;
    if (falta !== ultimaCuentaReanudar) sonarCuentaReanudar();
    ultimaCuentaReanudar = falta;
    return true;
  }
  const detenido = descanso.reanuda - descanso.pausa;
  descanso.desde += detenido;
  if (descanso.hasta) descanso.hasta += detenido;
  descanso.pausa = descanso.reanuda = null;
  ultimaCuentaReanudar = undefined;
  guardarSesion(datos);
  sonarReanudar();
  return false;
}

function actualizarRelojSesion() {
  if (!sesionGuiada) return;
  const { datos } = sesionGuiada;
  if (!datos.cierre) relojSesion.textContent = minutosYSegundos((Date.now() - datos.inicio) / 1000);
  if (sesionGuiada.trabajo) {
    actualizarTrabajoSesion();
    return;
  }
  if (!datos.descanso) return;
  if (datos.descanso.reanuda && contarParaReanudar(datos)) return;
  const { hasta, desde, pausa } = datos.descanso;
  // En pausa, el reloj queda detenido en el momento en que se pulsó el botón.
  const ahora = pausa ?? Date.now();
  pintarBotonPausa(botonPausarDescanso, pausa ? "reanudar" : "pausar");
  botonSumarDescanso.disabled = false;
  botonPausarDescanso.hidden = !pausa && Boolean(hasta) && hasta <= ahora;
  const reloj = document.querySelector("#reloj-descanso");
  const mensaje = document.querySelector("#mensaje-descanso");
  if (!hasta) {
    reloj.textContent = minutosYSegundos((ahora - desde) / 1000);
    mensaje.textContent = pausa ? "Descanso en pausa" : "Descansa lo que necesites";
    return;
  }
  const falta = Math.ceil((hasta - ahora) / 1000);
  reloj.textContent = minutosYSegundos(falta);
  pasoDescansoSesion.classList.toggle("descanso-listo", falta <= 0);
  const texto = pausa ? "Descanso en pausa" : falta > 0 ? "Descanso" : "¡Listo! Vamos con la siguiente";
  if (mensaje.textContent !== texto) mensaje.textContent = texto;
  if (pausa) return;
  if (falta !== ultimaCuentaDescanso && falta > 0 && falta <= segundosAvisoFinal) sonarCuentaDescanso();
  ultimaCuentaDescanso = falta;
  if (falta <= 0 && !datos.descanso.avisado) {
    datos.descanso.avisado = true;
    guardarSesion(datos);
    sonarFinDescanso();
    navigator.vibrate?.([200, 100, 200]);
  }
}

formularioSerieSesion.addEventListener("submit", (evento) => {
  evento.preventDefault();
  if (!formularioSerieSesion.reportValidity()) return;
  prepararSonidoDescanso();
  const { repeticiones, peso } = formularioSerieSesion.elements;
  const tiempo = segundosPorSerie(sesionGuiada.ejercicios[sesionGuiada.datos.actual]);
  if (tiempo) comenzarTrabajo(tiempo, peso.valueAsNumber);
  else registrarSerieSesion({ repeticiones: repeticiones.valueAsNumber, peso_kg: peso.valueAsNumber });
});

function registrarSerieSesion(medidas) {
  const { datos, ejercicios, claves } = sesionGuiada;
  const ejercicio = ejercicios[datos.actual];
  const clave = claves[datos.actual];
  sesionGuiada.trabajo = null;
  datos.series[clave].push({
    numero_serie: (seriesHechasSesion(datos.actual).at(-1)?.numero_serie ?? 0) + 1,
    ...medidas,
    carga_indicada: nivelesCargaRutina.includes(ejercicio.peso) ? ejercicio.peso : null, enviada: false, hora: Math.round(Date.now() / 1000),
  });
  const siguiente = ejercicioCompleto(datos.actual) ? siguienteEjercicioSesion() : datos.actual;
  const segundos = descansoPlanificado(ejercicio);
  datos.descanso = siguiente === null ? null : { siguiente, desde: Date.now(), hasta: segundos ? Date.now() + segundos * 1000 : null };
  guardarSesion(datos);
  sincronizarSesionAbierta();
  if (siguiente === null) {
    pintarSesionGuiada();
    abrirCierreSesion("¡Completaste todas las series!");
    return;
  }
  pintarSesionGuiada();
  document.querySelector("#seguir-sesion").focus();
}

// Cualquier toque durante el entrenamiento recupera el audio si el teléfono lo cortó.
dialogoSesion.addEventListener("click", prepararSonidoDescanso);
document.querySelector("#seguir-sesion").addEventListener("click", () => irAEjercicioSesion(sesionGuiada.datos.descanso.siguiente));
botonPausarDescanso.addEventListener("click", () => {
  const { datos } = sesionGuiada;
  const { descanso } = datos;
  prepararSonidoDescanso();
  if (descanso.pausa) {
    // Un segundo toque durante la cuenta la cancela y deja el descanso en pausa.
    descanso.reanuda = descanso.reanuda ? null : Date.now() + 3000;
    ultimaCuentaReanudar = undefined;
  } else {
    descanso.pausa = Date.now();
  }
  guardarSesion(datos);
  actualizarRelojSesion();
});
botonSumarDescanso.addEventListener("click", () => {
  const { datos } = sesionGuiada;
  prepararSonidoDescanso();
  datos.descanso.hasta = Math.max(datos.descanso.pausa ?? Date.now(), datos.descanso.hasta) + 15_000;
  datos.descanso.avisado = false;
  guardarSesion(datos);
  actualizarRelojSesion();
});
for (const boton of formularioSerieSesion.querySelectorAll("[data-ajuste]")) {
  boton.addEventListener("click", () => {
    const campo = formularioSerieSesion.elements[boton.dataset.campo];
    const minimo = Number(campo.min);
    campo.value = Math.max(minimo, Math.round(((campo.valueAsNumber || 0) + Number(boton.dataset.ajuste)) * 100) / 100);
  });
}

// Permite comparar cada serie con el pulso si después sube el archivo de su reloj.
function marcasSesion() {
  const { datos, claves, ejercicios } = sesionGuiada;
  return claves.flatMap((clave, indice) => datos.series[clave].filter(({ hora }) => hora)
    .map(({ numero_serie, hora }) => ({ nombre: ejercicios[indice].nombre, serie: numero_serie, fin: hora })));
}

function abrirCierreSesion(mensaje) {
  const { datos } = sesionGuiada;
  if (!Object.values(datos.series).some((series) => series.length) && !Object.values(datos.previas).some((series) => series.length)) {
    estadoSesion.textContent = "Registra al menos una serie antes de terminar.";
    return;
  }
  sesionGuiada.trabajo = null;
  document.querySelector("#mensaje-cierre-sesion").textContent = mensaje;
  formularioCierreSesion.elements.duracion.value = Math.min(600, Math.max(1, Math.round((Date.now() - datos.inicio) / 60_000)));
  mostrarPasoSesion("cierre");
  document.querySelector("#titulo-cierre-sesion").focus();
}

document.querySelector("#terminar-sesion").addEventListener("click", () => {
  const { ejercicios } = sesionGuiada;
  const faltan = ejercicios.filter((_, indice) => !ejercicioCompleto(indice)).length;
  abrirCierreSesion(faltan ? `Te ${faltan === 1 ? "falta 1 ejercicio" : `faltan ${faltan} ejercicios`} por completar. Puedes terminar igual.` : "¡Completaste todas las series!");
});
document.querySelector("#volver-sesion").addEventListener("click", pintarSesionGuiada);

formularioCierreSesion.addEventListener("submit", async (evento) => {
  evento.preventDefault();
  const { datos } = sesionGuiada;
  const { esfuerzo, duracion, nota } = formularioCierreSesion.elements;
  const guardar = formularioCierreSesion.querySelector('[type="submit"]');
  if (guardar.disabled) return;
  guardar.disabled = true;
  estadoSesion.textContent = "Guardando entrenamiento…";
  while (enviandoSesion) await enviandoSesion;
  datos.cierre = {
    id: datos.id, inicio: new Date(datos.inicio).toISOString(), duracion_min: duracion.valueAsNumber,
    esfuerzo: Number(esfuerzo.value), nota: nota.value.trim() || null, marcas: marcasSesion(),
  };
  datos.descanso = null;
  guardarSesion(datos);
  const completo = await sincronizarSesionAbierta();
  if (completo) localStorage.removeItem(claveSesion(datos));
  guardar.disabled = false;
  sesionGuiada = undefined;
  dialogoSesion.close();
  await refrescarDiaRutina();
  avisoComenzarRutina.textContent = completo
    ? "¡Entrenamiento guardado! Marianita ya puede verlo."
    : "Entrenamiento guardado en este equipo. Se enviará cuando vuelvas a abrir tu rutina con conexión.";
  avisoComenzarRutina.focus();
});

document.querySelector("#salir-sesion").addEventListener("click", () => dialogoSesion.close());
dialogoSesion.addEventListener("close", () => {
  clearInterval(intervaloSesion);
  detenerSonidoDescanso();
  bloqueoPantallaSesion?.release().catch(() => {});
  bloqueoPantallaSesion = undefined;
  if (!sesionGuiada) return;
  // Salir no termina el entrenamiento: queda abierto para continuar hoy.
  if (!Object.values(sesionGuiada.datos.series).some((series) => series.length)) localStorage.removeItem(claveSesion(sesionGuiada.datos));
  sesionGuiada = undefined;
  refrescarDiaRutina();
});
document.addEventListener("visibilitychange", () => {
  if (!document.hidden && dialogoSesion.open) mantenerPantallaSesion();
});
window.addEventListener("online", () => {
  if (sesionGuiada) sincronizarSesionAbierta();
});
