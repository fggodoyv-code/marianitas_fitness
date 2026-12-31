const clienteProgreso = document.querySelector("#cliente-progreso");
const rutinaProgreso = document.querySelector("#rutina-progreso");
const ejercicioProgreso = document.querySelector("#ejercicio-progreso");
const periodoProgreso = document.querySelector("#periodo-progreso");
const metricaProgreso = document.querySelector("#metrica-progreso");
const actualizarProgreso = document.querySelector("#actualizar-progreso");
const estadoProgreso = document.querySelector("#estado-progreso");
const detalleProgreso = document.querySelector("#detalle-progreso");
const filasEstadoGrupo = document.querySelector("#filas-estado-grupo");
const fechaProgreso = document.querySelector("#fecha-progreso");
const detalleHistorialProgreso = document.querySelector("#detalle-historial-progreso");
const panelEjercicioProgreso = document.querySelector("#panel-ejercicio-progreso");

const fechaCortaProgreso = new Intl.DateTimeFormat("es-CL", { day: "numeric", month: "short", timeZone: "UTC" });
const metricasSemana = {
  sesiones: { texto: ({ sesiones, planificadas }) => planificadas ? `${sesiones} de ${planificadas} sesiones planificadas` : `${sesiones} ${sesiones === 1 ? "sesión" : "sesiones"}` },
  volumen: { texto: ({ volumen }) => `${numeroProgreso.format(Math.round(volumen))} kg × rep` },
  series: { texto: ({ series }) => `${series} series` },
  carga: {
    texto: ({ carga, cerradas, esfuerzo }) => cerradas
      ? `carga ${numeroProgreso.format(carga)}, esfuerzo medio ${numeroProgreso.format(Math.round(esfuerzo * 10) / 10)} en ${cerradas} ${cerradas === 1 ? "sesión" : "sesiones"}`
      : "sin esfuerzo registrado",
  },
};
let clientesProgreso = new Map();
let registrosHistorialProgreso = [];
let metricaSemana = "sesiones";
let hoyProgreso = "";

function fechaCorta(fecha) {
  return fechaCortaProgreso.format(interpretarFechaRutina(fecha));
}

function cambioConSigno(valor) {
  return `${valor > 0 ? "+" : valor < 0 ? "−" : ""}${numeroProgreso.format(Math.abs(valor))} %`;
}

function etiquetaEstadoProgreso({ color, texto }) {
  const etiqueta = document.createElement("span");
  etiqueta.className = "situacion-rutina";
  const luz = document.createElement("span");
  luz.className = `luz-seguimiento luz-seguimiento-${color}`;
  luz.setAttribute("aria-hidden", "true");
  etiqueta.append(luz, texto);
  return etiqueta;
}

function textoUltimoEntrenamiento({ ultima, diasSinEntrenar }) {
  if (!ultima) return "Sin registros";
  return diasSinEntrenar === 0 ? "Hoy" : diasSinEntrenar === 1 ? "Ayer" : `Hace ${diasSinEntrenar} días`;
}

function pintarEstadoGrupo() {
  const filas = [...clientesProgreso].sort(([, a], [, b]) =>
    a.analisis.estado.prioridad - b.analisis.estado.prioridad || a.nombre.localeCompare(b.nombre, "es"));
  filasEstadoGrupo.replaceChildren(...filas.map(([correo, { nombre, analisis }]) => {
    const fila = document.createElement("tr");
    if (correo === clienteProgreso.value) fila.setAttribute("aria-current", "true");
    const abrir = botonCliente(nombre, `Ver el progreso de ${nombre}`, () => {
      clienteProgreso.value = correo;
      cambiarClienteProgreso();
      document.querySelector("#nombre-progreso").focus();
    });
    abrir.classList.add("nombre-fila");
    const cumplimiento = document.createElement("div");
    if (analisis.cumplimiento) {
      const { porcentaje, hechas, planificadas } = analisis.cumplimiento;
      const barra = barraAvanceRutina({ avance: porcentaje / 100 });
      cumplimiento.append(`${porcentaje} %`, lineaDetalle(`${hechas} de ${planificadas} sesiones`), barra);
    } else {
      cumplimiento.textContent = "Sin plan en ese período";
    }
    for (const [titulo, contenido] of [
      ["Marianita", abrir], ["Estado", etiquetaEstadoProgreso(analisis.estado)],
      ["Último entrenamiento", textoUltimoEntrenamiento(analisis)], ["Cumplimiento", cumplimiento],
      ["Volumen", analisis.volumen ? cambioConSigno(analisis.volumen.porcentaje) : "Faltan semanas para comparar"],
    ]) {
      const celda = fila.insertCell();
      celda.dataset.titulo = titulo;
      celda.append(contenido);
    }
    return fila;
  }));
  document.querySelector("#tabla-estado-grupo").hidden = filas.length === 0;
}

function pintarIndicadoresProgreso(cliente, ejercicios) {
  const { cumplimiento, volumen, seguidas } = cliente.analisis;
  const suben = ejercicios.filter(({ tendencia }) => tendencia === "sube").length;
  const comparables = ejercicios.filter(({ tendencia }) => tendencia).length;
  document.querySelector("#indicadores-progreso").replaceChildren(...[
    ["Cumplimiento, 4 semanas", cumplimiento ? `${cumplimiento.porcentaje} %` : "—", cumplimiento ? `${cumplimiento.hechas} de ${cumplimiento.planificadas} sesiones planificadas` : "No había rutina planificada"],
    ["Semanas seguidas entrenando", String(seguidas), textoUltimoEntrenamiento(cliente.analisis) === "Sin registros" ? "Sin registros" : `Último registro: ${textoUltimoEntrenamiento(cliente.analisis).toLowerCase()}`],
    ["Volumen semanal", volumen ? cambioConSigno(volumen.porcentaje) : "—", volumen ? `${numeroProgreso.format(Math.round(volumen.ahora))} kg × rep, antes ${numeroProgreso.format(Math.round(volumen.antes))}` : "Faltan semanas para comparar"],
    ["Ejercicios que suben", comparables ? `${suben} de ${comparables}` : "—", comparables ? "Con 4 o más sesiones en el período" : "Hacen falta 4 sesiones por ejercicio"],
  ].map(([titulo, valor, detalle]) => {
    const dato = document.createElement("div");
    dato.append(textoProgreso("span", titulo), textoProgreso("strong", valor), lineaDetalle(detalle));
    return dato;
  }));
}

function pintarLecturaProgreso(cliente, ejercicios, zonas) {
  const { cumplimiento, volumen, vigente, diasSinEntrenar, estado } = cliente.analisis;
  const frases = [];
  if (estado.prioridad === 0) {
    frases.push(diasSinEntrenar === null
      ? "Tiene una rutina vigente y todavía no registra entrenamientos. Conviene preguntarle si pudo abrirla."
      : `Lleva ${diasSinEntrenar} días sin registrar con una rutina vigente. Conviene escribirle.`);
  }
  if (!vigente) frases.push("No tiene una rutina publicada para hoy.");
  if (cumplimiento) {
    const faltan = cumplimiento.planificadas - cumplimiento.hechas;
    frases.push(faltan === 0
      ? "Completó todas las sesiones planificadas en las últimas 4 semanas."
      : `Le faltaron ${faltan} de ${cumplimiento.planificadas} sesiones planificadas en las últimas 4 semanas.`);
  }
  const conCambio = ejercicios.filter(({ tendencia }) => tendencia).sort((a, b) => b.cambio - a.cambio);
  const mejor = conCambio[0];
  if (mejor?.tendencia === "sube") {
    frases.push(`Su mayor avance está en ${mejor.nombre}: ${medidasEjercicio[mejor.medida].nombre.toLowerCase()} ${cambioConSigno(mejor.cambio)} entre el inicio y el final del período.`);
  }
  const bajan = conCambio.filter(({ tendencia }) => tendencia === "baja").map(({ nombre }) => nombre);
  if (bajan.length) frases.push(`${bajan.length === 1 ? "Bajó" : "Bajaron"} en el período: ${bajan.join(", ")}. Revisa la carga, el descanso o si tuvo molestias.`);
  if (volumen && Math.abs(volumen.porcentaje) >= 25) {
    frases.push(`Su volumen semanal ${volumen.porcentaje > 0 ? "subió" : "bajó"} ${numeroProgreso.format(Math.abs(volumen.porcentaje))} % frente a las 4 semanas anteriores. Es un cambio grande: revisa si estaba previsto.`);
  }
  if (zonas.length >= 2) frases.push(`Trabajó más ${zonas[0][0].toLowerCase()} (${zonas[0][1]} series) y menos ${zonas.at(-1)[0].toLowerCase()} (${zonas.at(-1)[1]} series).`);
  const fin = vigente && calcularFinRutina(vigente.semana._plan.inicio, vigente.semana._plan.semanas);
  if (fin && (fin - interpretarFechaRutina(hoyProgreso)) / milisegundosDia < 14) frases.push(`Su rutina «${vigente.semana._plan.titulo}» termina el ${mostrarFechaRutina(fin)}.`);
  document.querySelector("#lectura-progreso").replaceChildren(
    ...(frases.length ? frases : ["Todavía no hay registros suficientes para leer una tendencia."]).map((frase) => textoProgreso("li", frase)));
}

function lecturaGrafico(texto) {
  const lectura = textoProgreso("p", texto);
  lectura.className = "dato-grafico";
  lectura.setAttribute("aria-live", "polite");
  return lectura;
}

function mostrarDatoAlPasar(nodo, lectura, texto) {
  const inicial = lectura.textContent;
  for (const evento of ["pointerenter", "focus", "click"]) nodo.addEventListener(evento, () => { lectura.textContent = texto; });
  for (const evento of ["pointerleave", "blur"]) nodo.addEventListener(evento, () => { lectura.textContent = inicial; });
}

function pintarSemanasProgreso(semanas) {
  const zona = document.querySelector("#grafico-semanas");
  const { texto } = metricasSemana[metricaSemana];
  const conPlan = metricaSemana === "sesiones";
  const maximo = Math.max(1, ...semanas.map((semana) => Math.max(semana[metricaSemana], conPlan ? semana.planificadas : 0)));
  const ultima = semanas.at(-1);
  const lectura = lecturaGrafico(`Esta semana, hasta hoy: ${texto(ultima)}`);
  const grafico = document.createElement("div");
  grafico.className = "barras-semanas";
  const cada = Math.ceil(semanas.length / 6);
  semanas.forEach((semana, indice) => {
    const columna = document.createElement("button");
    columna.type = "button";
    columna.className = "barra-semana";
    const detalle = `Semana del ${fechaCorta(semana.inicio)}${semana.enCurso ? ", hasta hoy" : ""}: ${texto(semana)}`;
    columna.setAttribute("aria-label", detalle);
    const pista = document.createElement("span");
    pista.className = "pista-semana";
    if (conPlan && semana.planificadas) {
      const plan = document.createElement("span");
      plan.className = "barra-plan";
      plan.style.height = `${semana.planificadas / maximo * 100}%`;
      pista.append(plan);
    }
    const hecho = document.createElement("span");
    hecho.className = "barra-hecha";
    hecho.style.height = `${semana[metricaSemana] / maximo * 100}%`;
    pista.append(hecho);
    const fecha = textoProgreso("span", (semanas.length - 1 - indice) % cada === 0 ? fechaCorta(semana.inicio) : "");
    fecha.className = "fecha-semana";
    columna.append(pista, fecha);
    mostrarDatoAlPasar(columna, lectura, detalle);
    grafico.append(columna);
  });
  const tope = textoProgreso("p", `Máximo del gráfico: ${numeroProgreso.format(Math.round(maximo))}${metricaSemana === "volumen" ? " kg × rep" : metricaSemana === "carga" ? " de carga" : ` ${metricaSemana}`}`);
  tope.className = "nota-grafico";
  zona.replaceChildren(lectura, grafico);
  if (conPlan) zona.append(leyendaProgreso([["marca-hecha", "Hechas"], ["marca-plan", "Planificadas"]]));
  zona.append(tope);
  if (metricaSemana === "carga") {
    const nota = textoProgreso("p", "Carga: esfuerzo del 1 al 10 multiplicado por los minutos de cada sesión cerrada con Comenzar rutina.");
    nota.className = "nota-grafico";
    zona.append(nota);
  }
}

function leyendaProgreso(marcas) {
  const leyenda = document.createElement("ul");
  leyenda.className = "leyenda-grafico";
  for (const [clase, texto] of marcas) {
    const fila = document.createElement("li");
    const marca = document.createElement("span");
    marca.className = clase;
    marca.setAttribute("aria-hidden", "true");
    fila.append(marca, texto);
    leyenda.append(fila);
  }
  return leyenda;
}

function pintarZonasProgreso({ zonas, sinZona }) {
  const contenedor = document.querySelector("#zonas-progreso");
  if (!zonas.length) {
    contenedor.replaceChildren(textoProgreso("p", "Todavía no hay series con una zona asignada en el catálogo."));
    return;
  }
  const lista = document.createElement("ul");
  lista.className = "barras-zonas";
  for (const [zona, series] of zonas) {
    const fila = document.createElement("li");
    const pista = document.createElement("span");
    pista.className = "pista-zona";
    pista.setAttribute("aria-hidden", "true");
    const barra = document.createElement("span");
    barra.style.width = `${series / zonas[0][1] * 100}%`;
    pista.append(barra);
    fila.append(textoProgreso("span", zona), pista, textoProgreso("strong", numeroProgreso.format(series)));
    lista.append(fila);
  }
  const nota = textoProgreso("p", `Un ejercicio puede sumar en más de una zona.${sinZona ? ` ${sinZona} series son de ejercicios sin zona en tu catálogo.` : ""}`);
  nota.className = "nota-grafico";
  contenedor.replaceChildren(lista, nota);
}

function pintarSesionesProgreso(sesiones) {
  const contenedor = document.querySelector("#sesiones-progreso");
  if (!sesiones.length) {
    contenedor.replaceChildren(textoProgreso("p", "Aparecerán cuando termine un entrenamiento con Comenzar rutina."));
    return;
  }
  const lista = document.createElement("ul");
  lista.className = "lista-sesiones";
  for (const sesion of [...sesiones].sort((a, b) => b.fecha.localeCompare(a.fecha) || b.inicio.localeCompare(a.inicio)).slice(0, 8)) {
    const fila = document.createElement("li");
    fila.append(textoProgreso("strong", fechaInicioRutina(sesion.fecha)),
      textoProgreso("span", `Esfuerzo ${sesion.esfuerzo} de 10, ${sesion.duracion_min} min, carga ${numeroProgreso.format(cargaSesion(sesion))}`));
    if (sesion.nota) fila.append(textoProgreso("p", `«${sesion.nota}»`));
    if (sesion.pulso) fila.append(detallePulsoSesion(administradorRutinas, sesion, sesion.pulso));
    lista.append(fila);
  }
  contenedor.replaceChildren(lista);
}

function pintarCalendarioProgreso(registros, planificadas, semanas) {
  const porFecha = new Map();
  for (const { fecha, series } of registros) porFecha.set(fecha, (porFecha.get(fecha) ?? 0) + series);
  const lectura = lecturaGrafico("Pasa por un día para ver el detalle.");
  const calendario = document.createElement("div");
  calendario.className = "calendario-entrenamientos";
  const dias = document.createElement("div");
  dias.className = "dias-calendario";
  dias.append(document.createElement("span"), ...diasDeportista.map(([, nombre]) => textoProgreso("span", nombre.slice(0, 2))));
  calendario.append(dias);
  let mesAnterior = "";
  for (const { inicio } of semanas) {
    const columna = document.createElement("div");
    const mes = new Intl.DateTimeFormat("es-CL", { month: "short", timeZone: "UTC" }).format(interpretarFechaRutina(inicio));
    const titulo = textoProgreso("span", mes === mesAnterior ? "" : mes);
    titulo.className = "mes-calendario";
    mesAnterior = mes;
    columna.append(titulo);
    for (let dia = 0; dia < 7; dia += 1) {
      const fecha = moverFecha(inicio, dia);
      const casilla = document.createElement("span");
      casilla.className = "casilla-calendario";
      if (fecha > hoyProgreso) casilla.classList.add("casilla-futura");
      else {
        const series = porFecha.get(fecha);
        const estado = series ? `${series} series registradas` : planificadas.has(fecha)
          ? fecha === hoyProgreso ? "entrenamiento planificado para hoy" : "planificado, sin registro" : "descanso";
        if (series) casilla.classList.add("casilla-hecha");
        else if (planificadas.has(fecha)) casilla.classList.add("casilla-pendiente");
        const detalle = `${fechaInicioRutina(fecha)}: ${estado}`;
        casilla.title = detalle;
        casilla.setAttribute("role", "img");
        casilla.setAttribute("aria-label", detalle);
        mostrarDatoAlPasar(casilla, lectura, detalle);
      }
      columna.append(casilla);
    }
    calendario.append(columna);
  }
  document.querySelector("#calendario-progreso").replaceChildren(lectura, calendario,
    leyendaProgreso([["marca-hecha", "Entrenó"], ["marca-pendiente", "Planificado, sin registro"], ["marca-descanso", "Descanso"]]));
  calendario.scrollLeft = calendario.scrollWidth;
}

function nodoSvgProgreso(etiqueta, atributos) {
  const nodo = document.createElementNS("http://www.w3.org/2000/svg", etiqueta);
  for (const [clave, valor] of Object.entries(atributos)) nodo.setAttribute(clave, valor);
  return nodo;
}

function miniaturaTendencia(valores) {
  const svg = nodoSvgProgreso("svg", { viewBox: "0 0 96 28", width: 96, height: 28, "aria-hidden": "true" });
  const [minimo, maximo] = [Math.min(...valores), Math.max(...valores)];
  const puntos = valores.map((valor, indice) => [
    4 + (valores.length > 1 ? indice / (valores.length - 1) : 0.5) * 88,
    maximo === minimo ? 14 : 24 - (valor - minimo) / (maximo - minimo) * 20,
  ]);
  if (puntos.length > 1) svg.append(nodoSvgProgreso("polyline", { points: puntos.map((punto) => punto.join(",")).join(" "), class: "linea-tendencia" }));
  const [cx, cy] = puntos.at(-1);
  svg.append(nodoSvgProgreso("circle", { cx, cy, r: 3.5, class: "punto-tendencia" }));
  return svg;
}

function etiquetaTendencia({ tendencia, cambio }) {
  const etiqueta = document.createElement("span");
  etiqueta.className = `tendencia tendencia-${tendencia || "sin-datos"}`;
  etiqueta.textContent = tendencia
    ? `${{ sube: "▲ Sube", baja: "▼ Baja", estable: "● Estable" }[tendencia]} ${cambioConSigno(cambio)}`
    : "Faltan sesiones";
  return etiqueta;
}

function pintarEjerciciosProgreso(ejercicios) {
  const contenedor = document.querySelector("#tabla-ejercicios-progreso");
  if (!ejercicios.length) {
    contenedor.replaceChildren(textoProgreso("p", "No hay ejercicios registrados en este período."));
    return;
  }
  const tabla = document.createElement("table");
  const cabecera = tabla.createTHead().insertRow();
  for (const titulo of ["Ejercicio", "Sesiones", "Última vez", "Mejor marca", "Tendencia", "Evolución"]) {
    const celda = textoProgreso("th", titulo);
    celda.scope = "col";
    cabecera.append(celda);
  }
  const cuerpo = tabla.createTBody();
  for (const ejercicio of ejercicios) {
    const ultima = ejercicio.sesiones.at(-1);
    const { nombre: medida, unidad } = medidasEjercicio[ejercicio.medida];
    const ver = botonCliente(ejercicio.nombre, `Ver el detalle de ${ejercicio.nombre}`, () => {
      ejercicioProgreso.value = ejercicio.nombre;
      pintarProgreso();
      panelEjercicioProgreso.querySelector("h2").focus();
    });
    ver.classList.add("nombre-fila");
    const marca = document.createElement("div");
    marca.append(`${numeroProgreso.format(Math.round(ejercicio.marca * 10) / 10)} ${unidad}`, lineaDetalle(medida));
    const vez = document.createElement("div");
    vez.append(`${textoMedidaSerie(ultima.mejor)} con ${numeroProgreso.format(ultima.peso)} kg`, lineaDetalle(fechaCorta(ultima.fecha)));
    const fila = cuerpo.insertRow();
    for (const [titulo, contenido] of [["Ejercicio", ver], ["Sesiones", String(ejercicio.sesiones.length)], ["Última vez", vez],
      ["Mejor marca", marca], ["Tendencia", etiquetaTendencia(ejercicio)], ["Evolución", miniaturaTendencia(ejercicio.valores)]]) {
      const celda = fila.insertCell();
      celda.dataset.titulo = titulo;
      celda.append(contenido);
    }
  }
  const nota = textoProgreso("p", "La fuerza estimada calcula cuánto podría levantar en una repetición, según el peso y las repeticiones registradas (fórmula de Epley, hasta 12 repeticiones). Es una referencia, no una prueba. La tendencia compara sus dos primeras y sus dos últimas sesiones del período.");
  nota.className = "nota-grafico";
  contenedor.replaceChildren(tabla, nota);
}

function medianaCargaProgreso(valores) {
  const orden = [...valores].sort((a, b) => a - b);
  const mitad = Math.floor(orden.length / 2);
  return orden.length % 2 ? orden[mitad] : (orden[mitad - 1] + orden[mitad]) / 2;
}

function referenciasCargaProgreso(registros) {
  const grupos = new Map();
  for (const { fecha, carga_indicada, repeticiones, peso_kg } of registros) {
    const nivel = nivelesCargaRutina.indexOf(carga_indicada);
    if (nivel < 0 || !repeticiones) continue;
    const clave = `${nivel}:${repeticiones}`;
    if (!grupos.has(clave)) grupos.set(clave, { nivel, repeticiones, dias: new Map() });
    const dias = grupos.get(clave).dias;
    if (!dias.has(fecha)) dias.set(fecha, []);
    dias.get(fecha).push(Number(peso_kg));
  }
  return [...grupos.values()].sort((a, b) => a.nivel - b.nivel || a.repeticiones - b.repeticiones)
    .map(({ nivel, repeticiones, dias }) => {
      const cargas = [...dias.values()].map(medianaCargaProgreso);
      return { nivel, repeticiones, dias: dias.size, peso: medianaCargaProgreso(cargas), min: Math.min(...cargas), max: Math.max(...cargas) };
    });
}

function pintarDetalleEjercicio(ejercicio, registros) {
  panelEjercicioProgreso.hidden = !ejercicio;
  if (!ejercicio) return;
  const { nombre: medida, unidad } = medidasEjercicio[ejercicio.medida];
  const titulo = textoProgreso("h2", ejercicio.nombre);
  titulo.id = "titulo-ejercicio-progreso";
  titulo.tabIndex = -1;
  const cabecera = document.createElement("div");
  cabecera.className = "barra-fichas";
  const todos = document.createElement("button");
  todos.type = "button";
  todos.className = "sesion";
  todos.textContent = "Ver todos los ejercicios";
  todos.addEventListener("click", () => {
    ejercicioProgreso.value = "";
    pintarProgreso();
    ejercicioProgreso.focus();
  });
  cabecera.append(titulo, todos);
  const describir = (sesion) => `${fechaCorta(sesion.fecha)}: ${numeroProgreso.format(Math.round(sesion[ejercicio.medida] * 10) / 10)} ${unidad} (${textoMedidaSerie(sesion.mejor)} con ${numeroProgreso.format(sesion.peso)} kg, ${sesion.series} series)`;
  const lectura = lecturaGrafico(describir(ejercicio.sesiones.at(-1)));
  const lienzo = document.createElement("div");
  lienzo.className = "linea-ejercicio";
  panelEjercicioProgreso.replaceChildren(cabecera, etiquetaTendencia(ejercicio), textoProgreso("h3", `${medida} por sesión (${unidad})`), lectura, lienzo);
  dibujarLineaEjercicio(lienzo, ejercicio, lectura, describir);

  const referencias = referenciasCargaProgreso(registros);
  if (referencias.length) {
    const lista = document.createElement("ul");
    for (const { nivel, repeticiones, dias, peso, min, max } of referencias) {
      lista.append(textoProgreso("li", `${nivelesCargaRutina[nivel]}, ${repeticiones} repeticiones: ${numeroProgreso.format(peso)} kg${dias >= 2 ? `, entre ${numeroProgreso.format(min)} y ${numeroProgreso.format(max)} kg en ${dias} días` : ". Solo hay un día registrado"}.`));
    }
    panelEjercicioProgreso.append(textoProgreso("h3", "Qué peso usa según la carga indicada"), lista);
  }
}

function dibujarLineaEjercicio(lienzo, { sesiones, valores }, lectura, describir) {
  const ancho = Math.max(260, lienzo.clientWidth);
  const alto = 220;
  const [bajo, tope] = [Math.min(...valores), Math.max(...valores)];
  const margen = Math.max((tope - bajo) * 0.15, tope * 0.03, 0.5);
  const [minimo, maximo] = [Math.max(0, bajo - margen), tope + margen];
  const izquierda = 46;
  const lapso = diasEntreFechas(sesiones[0].fecha, sesiones.at(-1).fecha);
  const x = (fecha) => lapso ? izquierda + 10 + diasEntreFechas(sesiones[0].fecha, fecha) / lapso * (ancho - izquierda - 26) : (izquierda + ancho) / 2;
  const y = (valor) => 184 - (valor - minimo) / (maximo - minimo) * 168;
  const svg = nodoSvgProgreso("svg", { width: ancho, height: alto, role: "group", "aria-label": "Evolución por sesión" });
  for (const fraccion of [0, 0.5, 1]) {
    const valor = minimo + (maximo - minimo) * fraccion;
    svg.append(nodoSvgProgreso("line", { x1: izquierda, x2: ancho - 8, y1: y(valor), y2: y(valor), class: "guia-grafico" }));
    const texto = nodoSvgProgreso("text", { x: izquierda - 8, y: y(valor) + 4, "text-anchor": "end" });
    texto.textContent = numeroProgreso.format(Math.round(valor * 10) / 10);
    svg.append(texto);
  }
  const puntos = sesiones.map((sesion, indice) => [x(sesion.fecha), y(valores[indice])]);
  svg.append(nodoSvgProgreso("polyline", { points: puntos.map((punto) => punto.join(",")).join(" "), class: "linea-tendencia" }));
  puntos.forEach(([cx, cy], indice) => {
    const grupo = nodoSvgProgreso("g", { tabindex: 0, role: "img", "aria-label": describir(sesiones[indice]), class: "punto-sesion" });
    grupo.append(nodoSvgProgreso("circle", { cx, cy, r: 14, fill: "transparent" }), nodoSvgProgreso("circle", { cx, cy, r: 4.5, class: "punto-tendencia" }));
    mostrarDatoAlPasar(grupo, lectura, describir(sesiones[indice]));
    svg.append(grupo);
  });
  for (const [indice, ancla] of [[0, "start"], ...(lapso ? [[sesiones.length - 1, "end"]] : [])]) {
    const texto = nodoSvgProgreso("text", { x: puntos[indice][0], y: 210, "text-anchor": lapso ? ancla : "middle" });
    texto.textContent = fechaCorta(sesiones[indice].fecha);
    svg.append(texto);
  }
  lienzo.replaceChildren(svg);
}

function pintarHistorialProgreso() {
  const registros = registrosHistorialProgreso.filter(({ fecha }) => !fechaProgreso.value || fecha === fechaProgreso.value);
  const tabla = document.createElement("table");
  const cabecera = tabla.createTHead().insertRow();
  for (const titulo of ["Fecha", "Rutina", "Ejercicio", "Carga indicada", "Serie", "Reps. o tiempo por serie", "Peso usado"]) {
    const celda = textoProgreso("th", titulo);
    celda.scope = "col";
    cabecera.append(celda);
  }
  const cuerpo = tabla.createTBody();
  const cantidades = new Map();
  const ordenados = [...registros].sort((a, b) => b.fecha.localeCompare(a.fecha) ||
    a.rutina - b.rutina || a.ejercicio.localeCompare(b.ejercicio) || a.numero_serie - b.numero_serie);
  for (const registro of ordenados) {
    const clave = JSON.stringify([registro.fecha, registro.rutina, registro.ejercicio]);
    const numero = (cantidades.get(clave) ?? 0) + 1;
    if (registro.numero_serie) cantidades.set(clave, numero);
    const fila = cuerpo.insertRow();
    for (const valor of [
      fechaInicioRutina(registro.fecha), registro.nombreRutina, registro.nombreEjercicio,
      registro.carga_indicada || (registro.cargaIndicada ? `${registro.cargaIndicada} (plan actual)` : "—"),
      registro.numero_serie ? String(numero) : `${registro.series} (registro agrupado)`,
      registro.segundos ? textoSegundos(registro.segundos) : numeroProgreso.format(registro.repeticiones), `${numeroProgreso.format(registro.peso_kg)} kg`,
    ]) fila.insertCell().textContent = valor;
  }
  detalleHistorialProgreso.replaceChildren(tabla);
}

function llenarOpciones(selector, inicial, opciones, conservar) {
  const anterior = conservar ? selector.value : "";
  selector.replaceChildren(new Option(inicial, ""), ...opciones.map(([valor, texto]) => new Option(texto, valor)));
  selector.value = opciones.some(([valor]) => String(valor) === anterior) ? anterior : "";
}

function cambiarClienteProgreso(conservar = false) {
  const cliente = clientesProgreso.get(clienteProgreso.value);
  if (!cliente) return;
  llenarOpciones(rutinaProgreso, "Todas las rutinas", cliente.rutinas.map(({ numero, nombre }) => [numero, `${nombre} (#${numero})`]), conservar);
  if (!conservar) ejercicioProgreso.value = "";
  pintarProgreso();
}

function zonasDelCatalogo(nombre) {
  const buscado = normalizarNombreEjercicio(nombre ?? "");
  return ejerciciosGuardados.find((ejercicio) => normalizarNombreEjercicio(ejercicio.nombre) === buscado)?.zonas ?? [];
}

function pintarProgreso() {
  const cliente = clientesProgreso.get(clienteProgreso.value);
  detalleProgreso.hidden = !cliente;
  if (!cliente) return;
  pintarEstadoGrupo();
  document.querySelector("#nombre-progreso").textContent = cliente.nombre;
  const cantidad = Number(periodoProgreso.value);
  const desde = moverFecha(lunesDeFecha(hoyProgreso), -(cantidad - 1) * 7);
  const numero = rutinaProgreso.value;
  const delPeriodo = cliente.registros.filter((registro) => registro.fecha >= desde && (!numero || String(registro.rutina) === numero));
  const planificadas = numero
    ? fechasPlanificadas(cliente.rutinas.filter((rutina) => String(rutina.numero) === numero), hoyProgreso)
    : cliente.analisis.planificadas;
  const ejercicios = analizarEjercicios(delPeriodo);
  llenarOpciones(ejercicioProgreso, "Todos los ejercicios",
    ejercicios.map(({ nombre }) => [nombre, nombre]).sort((a, b) => a[0].localeCompare(b[0], "es")), true);
  const elegido = ejercicios.find(({ nombre }) => nombre === ejercicioProgreso.value);
  const registros = elegido ? delPeriodo.filter(({ nombreEjercicio }) => nombreEjercicio === elegido.nombre) : delPeriodo;
  const sesiones = cliente.sesiones.filter((sesion) => sesion.fecha >= desde && (!numero || String(sesion.rutina) === numero));
  const semanas = agregarCargaSemanal(semanasProgreso(delPeriodo, planificadas, hoyProgreso, cantidad), sesiones);
  const zonas = seriesPorZona(delPeriodo, zonasDelCatalogo);
  pintarIndicadoresProgreso(cliente, ejercicios);
  pintarLecturaProgreso(cliente, ejercicios, zonas.zonas);
  pintarDetalleEjercicio(elegido, registros);
  pintarSemanasProgreso(semanas);
  pintarZonasProgreso(zonas);
  pintarSesionesProgreso(sesiones);
  pintarCalendarioProgreso(delPeriodo, planificadas, semanas);
  pintarEjerciciosProgreso(ejercicios);
  registrosHistorialProgreso = registros;
  llenarOpciones(fechaProgreso, "Todas las fechas",
    [...new Set(registros.map(({ fecha }) => fecha))].sort().reverse().map((fecha) => [fecha, fechaInicioRutina(fecha)]), true);
  pintarHistorialProgreso();
}

async function cargarProgreso() {
  if (actualizarProgreso.disabled) return;
  actualizarProgreso.disabled = true;
  estadoProgreso.textContent = "Cargando entrenamientos…";
  try {
    const servicio = await obtenerSupabaseRutinas("administrador");
    const [rutinas, registros, sesiones, pulsos] = await Promise.all([
      leerPaginasProgreso(() => servicio.from("rutinas_publicadas").select("numero,correo,nombre,semana").order("numero")),
      leerPaginasProgreso(() => servicio.from("registros_entrenamiento").select("rutina,fecha,ejercicio,numero_serie,series,repeticiones,segundos,peso_kg,carga_indicada")
        .order("usuario").order("rutina").order("fecha").order("ejercicio").order("numero_serie")),
      // Sin la tabla de sesiones, el resto del análisis sigue disponible.
      leerPaginasProgreso(() => servicio.from("sesiones_entrenamiento").select("id,rutina,fecha,inicio,duracion_min,esfuerzo,nota").order("fecha").order("id"))
        .catch((error) => {
          if (["PGRST205", "42P01"].includes(error?.code)) return [];
          throw error;
        }),
      // El pulso es opcional: si falla, el análisis sigue sin él.
      leerPaginasProgreso(() => servicio.from("pulso_sesiones").select("sesion,inicio,duracion_s,pulso_medio,pulso_max,pulso_referencia,zonas").order("sesion")).catch(() => []),
    ]);
    clientesProgreso = new Map();
    const porRutina = new Map();
    for (const { numero, correo, nombre, semana } of rutinas) {
      if (!clientesProgreso.has(correo)) {
        clientesProgreso.set(correo, { nombre: nombre?.trim() || "Cliente sin nombre", rutinas: [], registros: [], sesiones: [] });
      }
      const cliente = clientesProgreso.get(correo);
      const nombreRutina = semana?._plan?.titulo || `Rutina ${numero}`;
      cliente.rutinas.push({ numero, nombre: nombreRutina, semana });
      const ejercicios = new Map();
      for (const [dia] of diasDeportista) {
        const lista = semana?.[dia];
        if (!Array.isArray(lista)) continue;
        clavesEjerciciosRutina(dia, lista).forEach((clave, indice) => ejercicios.set(clave, lista[indice]));
      }
      porRutina.set(numero, { cliente, ejercicios, nombreRutina });
    }
    for (const registro of registros) {
      const plan = porRutina.get(registro.rutina);
      if (!plan) continue;
      const ejercicio = plan.ejercicios.get(registro.ejercicio);
      let nombre = ejercicio?.nombre;
      let equipo = ejercicio?.equipo;
      if (!nombre && registro.ejercicio.startsWith("[")) {
        try {
          [, nombre, equipo] = JSON.parse(registro.ejercicio.slice(0, registro.ejercicio.lastIndexOf(":")));
        } catch {
          // El identificador no contiene un nombre de ejercicio recuperable.
        }
      }
      const repetido = equipo && normalizarNombreEjercicio(nombre ?? "").includes(normalizarNombreEjercicio(equipo));
      const nombreEjercicio = nombre ? equipo && !repetido ? `${nombre} (${equipo.toLowerCase()})` : nombre : `Ejercicio sin nombre (${registro.ejercicio})`;
      plan.cliente.registros.push({ ...registro, nombreEjercicio, nombreBase: nombre, nombreRutina: plan.nombreRutina, cargaIndicada: ejercicio?.peso });
    }
    const pulsoPorSesion = new Map(pulsos.map((pulso) => [pulso.sesion, pulso]));
    for (const sesion of sesiones) sesion.pulso = pulsoPorSesion.get(sesion.id);
    for (const sesion of sesiones) porRutina.get(sesion.rutina)?.cliente.sesiones.push(sesion);
    hoyProgreso = fechaActualEnChile().toISOString().slice(0, 10);
    for (const cliente of clientesProgreso.values()) cliente.analisis = analizarCliente(cliente, hoyProgreso);
    const anterior = clienteProgreso.value;
    const opciones = [...clientesProgreso].sort((a, b) => a[1].nombre.localeCompare(b[1].nombre, "es"));
    clienteProgreso.replaceChildren(...opciones.map(([correo, { nombre }]) => new Option(nombre, correo)));
    const conDatos = opciones.find(([, { registros: propios }]) => propios.length) ?? opciones[0];
    clienteProgreso.value = clientesProgreso.has(anterior) ? anterior : conDatos?.[0] ?? "";
    estadoProgreso.textContent = opciones.length ? "" : "Cuando publiques una rutina, aquí verás cómo avanza cada Marianita.";
    if (!opciones.length) {
      detalleProgreso.hidden = true;
      document.querySelector("#tabla-estado-grupo").hidden = true;
    }
    cambiarClienteProgreso(clienteProgreso.value === anterior);
  } catch {
    estadoProgreso.textContent = "No se pudo cargar el seguimiento. Revisa la conexión y la configuración de Supabase.";
  } finally {
    actualizarProgreso.disabled = false;
  }
}

function fichaDeProgreso() {
  const indice = clientes.findIndex((ficha) => valorFicha(ficha, "correo")?.trim().toLowerCase() === clienteProgreso.value);
  if (indice < 0) estadoProgreso.textContent = "Esta Marianita no tiene una ficha en este navegador.";
  return indice;
}

document.querySelector("#rutinas-progreso").addEventListener("click", () => {
  const indice = fichaDeProgreso();
  if (indice < 0) return;
  navegarVista("#clientes");
  abrirGestionRutinas(clientes[indice], indice);
});
document.querySelector("#chat-progreso").addEventListener("click", () => {
  abrirChatConCliente(clienteProgreso.value, clientesProgreso.get(clienteProgreso.value).nombre);
});
actualizarProgreso.addEventListener("click", cargarProgreso);
clienteProgreso.addEventListener("change", () => cambiarClienteProgreso());
for (const selector of [rutinaProgreso, ejercicioProgreso, periodoProgreso]) selector.addEventListener("change", pintarProgreso);
fechaProgreso.addEventListener("change", pintarHistorialProgreso);
for (const boton of metricaProgreso.querySelectorAll("button")) {
  boton.addEventListener("click", () => {
    metricaSemana = boton.dataset.metrica;
    for (const otro of metricaProgreso.querySelectorAll("button")) otro.setAttribute("aria-pressed", String(otro === boton));
    pintarProgreso();
  });
}
let ajusteAnchoProgreso;
window.addEventListener("resize", () => {
  clearTimeout(ajusteAnchoProgreso);
  ajusteAnchoProgreso = setTimeout(() => {
    if (!panelEjercicioProgreso.hidden && !detalleProgreso.closest("[hidden]")) pintarProgreso();
  }, 200);
});
