const diasDeportista = [
  ["lunes", "Lunes"], ["martes", "Martes"], ["miercoles", "Miércoles"], ["jueves", "Jueves"],
  ["viernes", "Viernes"], ["sabado", "Sábado"], ["domingo", "Domingo"],
];
const semanaEjemplo = {
  lunes: [
    { nombre: "Remo en polea", equipo: "Polea", series: "3", repeticiones: "10", peso: "Cómodo", descansoSegundos: "45",
      notas: "Lleva el agarre hacia el torso y vuelve con control.", indicacion: "Haz una pausa breve al acercar el agarre." },
    { nombre: "Sentadilla a silla", equipo: "Peso corporal", series: "2", repeticiones: "8", descansoMinutos: "1",
      notas: "Toca la silla suavemente y vuelve a ponerte de pie." },
  ],
};
const listaRutinaDeportista = document.querySelector("#lista-rutina-deportista");
const avisoVistaRutina = document.querySelector("#aviso-vista-rutina");
const selectorDiasDeportista = document.querySelector("#dias-deportista");
let rutinaDeportista;
let servicioRutinaDeportista;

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
        const archivo = await operarArchivoEjercicio("readonly", (almacen) => almacen.get(ejercicio.archivo.id));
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
  const cabecera = document.createElement("div");
  cabecera.className = "cabecera-tarjeta-rutina";
  cabecera.append(textoRutina("h3", ejercicio.nombre));
  if (ejercicio.equipo) cabecera.append(textoRutina("span", ejercicio.equipo));
  tarjeta.append(cabecera);

  const descanso = [
    ejercicio.descansoMinutos && `${ejercicio.descansoMinutos} min`,
    ejercicio.descansoSegundos && `${ejercicio.descansoSegundos} s`,
  ].filter(Boolean).join(" ");
  const metricas = [
    ["Series", ejercicio.series], ["Repeticiones", ejercicio.repeticiones],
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
    tarjeta.append(datos);
  }
  if (ejercicio.notas) tarjeta.append(textoRutina("h4", "Cómo hacerlo"), textoRutina("p", ejercicio.notas, "indicacion-rutina"));
  if (ejercicio.indicacion) {
    const indicacion = document.createElement("div");
    indicacion.className = "nota-personal-rutina";
    indicacion.append(textoRutina("h4", "Indicación para ti"), textoRutina("p", ejercicio.indicacion, "indicacion-rutina"));
    tarjeta.append(indicacion);
  }
  adjuntarMedioRutina(tarjeta, ejercicio);
  return tarjeta;
}

function mostrarDiaDeportista(clave, nombre) {
  for (const medio of listaRutinaDeportista.querySelectorAll('img[src^="blob:"], video[src^="blob:"]')) {
    URL.revokeObjectURL(medio.src);
  }
  const ejercicios = rutinaDeportista[clave] ?? [];
  document.querySelector("#titulo-dia-deportista").textContent = nombre;
  document.querySelector("#cantidad-ejercicios-dia").textContent = `${ejercicios.length} ${ejercicios.length === 1 ? "ejercicio" : "ejercicios"}`;
  document.querySelector("#dia-deportista-vacio").hidden = ejercicios.length > 0;
  listaRutinaDeportista.replaceChildren(...ejercicios.map(crearTarjetaRutina));
}

function mostrarRutinaDeportista() {
  const identificador = new URLSearchParams(location.search).get("rutina");
  const cliente = identificador ? leerClientes().find((ficha) => ficha.idRutina === identificador) : null;
  if (identificador && !cliente?.rutinaSemanal) {
    avisoVistaRutina.textContent = "Esta rutina no está disponible en este navegador.";
    return;
  }
  const nombre = cliente
    ? [cliente.nombres, cliente.paterno, cliente.materno].filter(Boolean).join(" ")
    : "Marianitas Fitness";
  avisoVistaRutina.textContent = cliente ? "Vista previa local de la rutina guardada." : "Rutina de ejemplo";
  pintarRutinaDeportista(nombre, cliente?.rutinaSemanal ?? semanaEjemplo);
}

function pintarRutinaDeportista(nombreCliente, semana) {
  rutinaDeportista = semana;
  document.querySelector("#nombre-deportista").textContent = nombreCliente;
  selectorDiasDeportista.replaceChildren();
  const [primerDia, primerNombre] = diasDeportista.find(([dia]) => rutinaDeportista[dia]?.length) ?? diasDeportista[0];
  for (const [dia, nombre] of diasDeportista) {
    const etiqueta = document.createElement("label");
    const opcion = document.createElement("input");
    opcion.type = "radio";
    opcion.name = "dia-deportista";
    opcion.value = dia;
    opcion.checked = dia === primerDia;
    opcion.setAttribute("aria-label", nombre);
    opcion.addEventListener("change", () => mostrarDiaDeportista(dia, nombre));
    etiqueta.append(opcion, textoRutina("span", nombre.slice(0, 3)));
    selectorDiasDeportista.append(etiqueta);
  }
  document.querySelector("#semana-deportista").hidden = false;
  mostrarDiaDeportista(primerDia, primerNombre);
}

async function abrirRutinaEnLinea(numero) {
  const acceso = document.querySelector("#acceso-deportista");
  const pedir = document.querySelector("#pedir-codigo-rutina");
  const validar = document.querySelector("#validar-codigo-rutina");
  const salir = document.querySelector("#salir-rutina-online");
  const seccionSemana = document.querySelector("#semana-deportista");
  let correoPendiente = "";
  servicioRutinaDeportista = await obtenerSupabaseRutinas("cliente");
  const auth = servicioRutinaDeportista.auth;

  async function cargarConSesion() {
    const sesion = await auth.getSession();
    acceso.hidden = Boolean(sesion.data.session);
    salir.hidden = !sesion.data.session;
    if (!sesion.data.session) {
      avisoVistaRutina.textContent = "Confirma tu correo para acceder a esta rutina.";
      return;
    }
    const resultado = await servicioRutinaDeportista.from("rutinas_publicadas")
      .select("nombre,semana").eq("numero", numero).maybeSingle();
    if (resultado.error || !resultado.data) {
      avisoVistaRutina.textContent = "Esta rutina no está disponible para el correo con el que iniciaste sesión.";
      seccionSemana.hidden = true;
      return;
    }
    avisoVistaRutina.textContent = "";
    pintarRutinaDeportista(resultado.data.nombre, resultado.data.semana);
  }

  pedir.addEventListener("submit", async (evento) => {
    evento.preventDefault();
    const boton = pedir.querySelector('button[type="submit"]');
    boton.disabled = true;
    const correo = pedir.elements.correo.value.trim().toLowerCase();
    try {
      const resultado = await auth.signInWithOtp({ email: correo });
      if (resultado.error) throw resultado.error;
      correoPendiente = correo;
      validar.reset();
      validar.hidden = false;
      avisoVistaRutina.textContent = "Revisa tu correo e ingresa el código que recibiste.";
      validar.elements.codigo.focus();
    } catch {
      avisoVistaRutina.textContent = "No se pudo enviar el código. Revisa el correo o vuelve a intentar más tarde.";
    } finally {
      boton.disabled = false;
    }
  });
  validar.addEventListener("submit", async (evento) => {
    evento.preventDefault();
    const boton = validar.querySelector('button[type="submit"]');
    boton.disabled = true;
    try {
      const resultado = await auth.verifyOtp({
        email: correoPendiente, token: validar.elements.codigo.value, type: "email",
      });
      if (resultado.error) throw resultado.error;
      validar.hidden = true;
      await cargarConSesion();
    } catch {
      avisoVistaRutina.textContent = "El código no se pudo verificar. Revísalo o pide uno nuevo.";
    } finally {
      boton.disabled = false;
    }
  });
  salir.addEventListener("click", async () => {
    await auth.signOut({ scope: "local" });
    seccionSemana.hidden = true;
    listaRutinaDeportista.replaceChildren();
    document.querySelector("#nombre-deportista").textContent = "";
    await cargarConSesion();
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
