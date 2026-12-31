const semanaEjemplo = {
  _plan: { titulosDias: { lunes: "Espalda y piernas" } },
  lunes: [
    { nombre: "Remo en polea", equipo: "Polea", series: "3", repeticiones: "15-12-10", peso: "Cómodo", descansoSegundos: "45",
      notas: "Lleva el agarre hacia el torso y vuelve con control.", indicacion: "Haz una pausa breve al acercar el agarre." },
    { nombre: "Sentadilla a silla", equipo: "Peso corporal", series: "2", repeticiones: "8", descansoMinutos: "1",
      notas: "Toca la silla suavemente y vuelve a ponerte de pie." },
    { nombre: "Plancha", equipo: "Peso corporal", series: "3", tiempoSegundos: "40", descansoSegundos: "30",
      notas: "Mantén la espalda recta y respira con calma." },
  ],
};
const listaRutinaDeportista = document.querySelector("#lista-rutina-deportista");
const avisoVistaRutina = document.querySelector("#aviso-vista-rutina");
const selectorDiasDeportista = document.querySelector("#dias-deportista");
let rutinaDeportista;
let servicioRutinaDeportista;
let contextoEntrenamiento;
let diaMostradoRutina;

function textoRutina(etiqueta, texto, clase) {
  const nodo = document.createElement(etiqueta);
  nodo.textContent = texto;
  if (clase) nodo.className = clase;
  return nodo;
}

function adjuntarMedioRutina(tarjeta, ejercicio) {
  const enlace = enlaceMaterial(ejercicio.material);
  if (enlace) {
    const abrir = textoRutina("a", "Abrir material explicativo", "sesion enlace-material-rutina");
    abrir.href = enlace;
    abrir.target = "_blank";
    abrir.rel = "noopener noreferrer";
    tarjeta.append(abrir);
  }
  if (!ejercicio.archivo?.id && !ejercicio.archivo?.ruta) return;

  const detalle = document.createElement("details");
  detalle.className = "material-rutina";
  detalle.append(textoRutina("summary", ejercicio.archivo.tipo?.startsWith("video/") ? "Ver video" : "Ver foto"));
  const contenido = document.createElement("div");
  detalle.append(contenido);
  tarjeta.append(detalle);
  detalle.addEventListener("toggle", async () => {
    if (!detalle.open || contenido.hasChildNodes()) return;
    contenido.textContent = "Cargando material…";
    try {
      let fuente;
      let tipo = ejercicio.archivo.tipo;
      if (ejercicio.archivo.ruta) {
        const firmado = await servicioRutinaDeportista.storage.from(carpetaRutinasPrivadas)
          .createSignedUrl(ejercicio.archivo.ruta, 300);
        if (firmado.error || !firmado.data?.signedUrl) throw new Error("Archivo no disponible");
        fuente = firmado.data.signedUrl;
      } else {
        const archivo = await leerArchivoEjercicio(ejercicio.archivo.id);
        if (!contenido.isConnected) return;
        if (!archivo) throw new Error("Archivo no encontrado");
        tipo = archivo.type;
        fuente = URL.createObjectURL(archivo);
      }
      if (!contenido.isConnected) return;
      const esVideo = tipo?.startsWith("video/");
      const medio = document.createElement(esVideo ? "video" : "img");
      if (esVideo) {
        medio.controls = true;
        medio.playsInline = true;
        medio.preload = "metadata";
      } else {
        medio.alt = `Foto explicativa de ${ejercicio.nombre}`;
      }
      medio.addEventListener("error", () => {
        if (fuente.startsWith("blob:")) URL.revokeObjectURL(fuente);
        contenido.textContent = "Este navegador no pudo reproducir el material.";
      }, { once: true });
      medio.src = fuente;
      contenido.replaceChildren(medio);
    } catch {
      contenido.textContent = "El archivo no está disponible en este navegador.";
    }
  });
}

function crearTarjetaRutina(ejercicio) {
  const tarjeta = document.createElement("li");
  tarjeta.className = "panel tarjeta-ejercicio-rutina";
  const detalle = document.createElement("details");
  const cabecera = document.createElement("summary");
  cabecera.className = "cabecera-tarjeta-rutina";
  cabecera.append(textoRutina("h3", ejercicio.nombre));
  if (ejercicio.equipo) cabecera.append(textoRutina("span", ejercicio.equipo));
  const contenido = document.createElement("div");
  detalle.append(cabecera, contenido);
  tarjeta.append(detalle);

  const descanso = [
    ejercicio.descansoMinutos && `${ejercicio.descansoMinutos} min`,
    ejercicio.descansoSegundos && `${ejercicio.descansoSegundos} s`,
  ].filter(Boolean).join(" ");
  const tiempo = segundosPorSerie(ejercicio);
  const metricas = [
    ["Series", ejercicio.series], tiempo ? ["Tiempo", textoSegundos(tiempo)] : ["Repeticiones", ejercicio.repeticiones],
    ["Peso", ejercicio.peso], ["Descanso", descanso],
  ].filter(([, valor]) => valor);
  if (metricas.length) {
    const datos = document.createElement("dl");
    datos.className = "metricas-rutina";
    for (const [etiqueta, valor] of metricas) {
      const metrica = document.createElement("div");
      metrica.append(textoRutina("dt", etiqueta), textoRutina("dd", valor));
      datos.append(metrica);
    }
    contenido.append(datos);
  }
  if (ejercicio.notas) contenido.append(textoRutina("h4", "Cómo hacerlo"), textoRutina("p", ejercicio.notas, "indicacion-rutina"));
  if (ejercicio.indicacion) {
    const indicacion = document.createElement("div");
    indicacion.className = "nota-personal-rutina";
    indicacion.append(textoRutina("h4", "Indicación para ti"), textoRutina("p", ejercicio.indicacion, "indicacion-rutina"));
    contenido.append(indicacion);
  }
  adjuntarMedioRutina(contenido, ejercicio);
  return { tarjeta, contenido };
}

function mostrarDiaDeportista(clave, nombre, fechaRegistro = fechaRecienteDeEntrenamiento(clave)) {
  for (const medio of listaRutinaDeportista.querySelectorAll('img[src^="blob:"], video[src^="blob:"]')) {
    URL.revokeObjectURL(medio.src);
  }
  diaMostradoRutina = [clave, nombre, fechaRegistro];
  const ejercicios = rutinaDeportista[clave] ?? [];
  const nombreConTitulo = nombreDiaConTitulo(clave, nombre, rutinaDeportista._plan?.titulosDias);
  prepararBotonSesion(contextoEntrenamiento, clave, nombre, ejercicios, nombreConTitulo);
  document.querySelector("#titulo-dia-deportista").textContent = nombreConTitulo;
  document.querySelector("#cantidad-ejercicios-dia").textContent = `${ejercicios.length} ${ejercicios.length === 1 ? "ejercicio" : "ejercicios"}`;
  document.querySelector("#dia-deportista-vacio").hidden = ejercicios.length > 0;
  const tarjetas = ejercicios.map(crearTarjetaRutina);
  listaRutinaDeportista.replaceChildren(...tarjetas.map(({ tarjeta }) => tarjeta));
  if (contextoEntrenamiento) {
    cargarRegistroDelDia(contextoEntrenamiento, clave, ejercicios, tarjetas.map(({ contenido }) => contenido), fechaRegistro);
  }
}

// Después de entrenar se muestran los registros de hoy.
async function refrescarDiaRutina() {
  const [clave, nombre] = diaMostradoRutina;
  mostrarDiaDeportista(clave, nombre, fechaHoySesion());
}

fechaEntrenamiento.addEventListener("change", () => {
  const fecha = interpretarFechaRutina(fechaEntrenamiento.value);
  if (!fecha || fecha > fechaActualEnChile()) return;
  const [dia, nombre] = diasDeportista[(fecha.getUTCDay() + 6) % 7];
  selectorDiasDeportista.querySelector(`input[value="${dia}"]`).checked = true;
  mostrarDiaDeportista(dia, nombre, fechaEntrenamiento.value);
});

function mostrarRutinaDeportista() {
  const identificador = new URLSearchParams(location.search).get("rutina");
  const cliente = identificador
    ? leerClientes().find((ficha) => rutinasDeCliente(ficha).some((rutina) => rutina.idRutina === identificador))
    : null;
  const rutina = cliente && rutinasDeCliente(cliente).find((plan) => plan.idRutina === identificador);
  if (identificador && !rutina) {
    avisoVistaRutina.textContent = "Esta rutina no está disponible en este navegador.";
    return;
  }
  avisoVistaRutina.textContent = cliente ? "Vista previa local de la rutina guardada." : "Rutina de ejemplo";
  pintarRutinaDeportista(rutina ? { ...rutina.rutinaSemanal, _plan: rutina } : semanaEjemplo);
}

function pintarRutinaDeportista(semana) {
  rutinaDeportista = semana;
  document.querySelector("#titulo-rutina-deportista").textContent = semana._plan?.titulo || "Tu rutina semanal";
  document.querySelector("#duracion-rutina-deportista").textContent = `Duración: ${duracionRutina(semana._plan?.semanas)}`;
  document.querySelector("#inicio-rutina-deportista").textContent = `Inicio: ${fechaInicioRutina(semana._plan?.inicio)}`;
  document.querySelector("#fin-rutina-deportista").textContent = `Fin de rutina: ${fechaFinRutina(semana._plan?.inicio, semana._plan?.semanas)}`;
  selectorDiasDeportista.replaceChildren();
  const [primerDia, primerNombre] = diaActualRutina();
  for (const [dia, nombre] of diasDeportista) {
    const etiqueta = document.createElement("label");
    const opcion = document.createElement("input");
    opcion.type = "radio";
    opcion.name = "dia-deportista";
    opcion.value = dia;
    opcion.checked = dia === primerDia;
    opcion.setAttribute("aria-label", nombreDiaConTitulo(dia, nombre, semana._plan?.titulosDias));
    opcion.addEventListener("change", () => mostrarDiaDeportista(dia, nombre));
    etiqueta.append(opcion, textoRutina("span", nombre.slice(0, 3)));
    selectorDiasDeportista.append(etiqueta);
  }
  document.querySelector("#semana-deportista").hidden = false;
  mostrarDiaDeportista(primerDia, primerNombre);
}

async function abrirRutinaEnLinea(numero) {
  const salir = document.querySelector("#salir-rutina-online");
  const volver = document.querySelector("#volver-mis-rutinas");
  const seccionSemana = document.querySelector("#semana-deportista");
  servicioRutinaDeportista = await obtenerSupabaseRutinas("cliente");
  const auth = servicioRutinaDeportista.auth;

  async function cargarConSesion() {
    seccionSemana.hidden = true;
    const sesion = await auth.getSession();
    if (!sesion.data.session) {
      location.replace("acceso.html?rutina=" + numero);
      return;
    }
    if (sessionStorage.getItem("marianitas_fitness.primera-clave") === sesion.data.session.user.email?.toLowerCase()) {
      location.replace("acceso.html?crear=1&rutina=" + numero);
      return;
    }
    salir.hidden = false;
    volver.hidden = false;
    const resultado = await servicioRutinaDeportista.from("rutinas_publicadas")
      .select("semana").eq("numero", numero).maybeSingle();
    if (resultado.error || !resultado.data) {
      avisoVistaRutina.textContent = "Esta rutina no está disponible para el correo con el que iniciaste sesión.";
      return;
    }
    avisoVistaRutina.textContent = "";
    contextoEntrenamiento = { servicio: servicioRutinaDeportista, numero, usuario: sesion.data.session.user.id };
    document.querySelector("#controles-registro-entrenamiento").hidden = false;
    pintarRutinaDeportista(resultado.data.semana);
    enviarSesionesPendientes(contextoEntrenamiento).then((enviadas) => {
      if (enviadas) refrescarDiaRutina();
    });
  }

  salir.addEventListener("click", async () => {
    salir.disabled = true;
    try {
      const resultado = await auth.signOut({ scope: "local" });
      if (resultado.error) throw resultado.error;
      seccionSemana.hidden = true;
      location.replace("index.html");
    } catch {
      avisoVistaRutina.textContent = "No se pudo cerrar la sesión. Vuelve a intentarlo.";
    } finally {
      salir.disabled = false;
    }
  });
  window.addEventListener("pageshow", (evento) => {
    if (evento.persisted) cargarConSesion().catch(() => {
      avisoVistaRutina.textContent = "No se pudo comprobar tu sesión.";
    });
  });
  await cargarConSesion();
}

const numeroEnLinea = new URLSearchParams(location.search).get("numero");
if (numeroEnLinea && /^[1-9][0-9]{0,9}$/.test(numeroEnLinea)) {
  if (location.protocol === "https:") history.replaceState(null, "", enlaceRutinaEnLinea(numeroEnLinea));
  abrirRutinaEnLinea(Number(numeroEnLinea)).catch(() => {
    avisoVistaRutina.textContent = "No se pudo conectar con el servicio de rutinas.";
  });
} else {
  try {
    mostrarRutinaDeportista();
  } catch {
    avisoVistaRutina.textContent = "No se pudo cargar la rutina.";
  }
}
