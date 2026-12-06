const clienteProgreso = document.querySelector("#cliente-progreso");
const periodoProgreso = document.querySelector("#periodo-progreso");
const metricaProgreso = document.querySelector("#metrica-progreso");
const actualizarProgreso = document.querySelector("#actualizar-progreso");
const estadoProgreso = document.querySelector("#estado-progreso");
const panelesProgreso = document.querySelector("#paneles-progreso");
const graficoProgreso = document.querySelector("#grafico-progreso");
const analisisProgreso = document.querySelector("#analisis-progreso");
const historialProgreso = document.querySelector("#historial-progreso");
const detalleHistorialProgreso = document.querySelector("#detalle-historial-progreso");
const fechaProgreso = document.querySelector("#fecha-progreso");
const ejercicioProgreso = document.querySelector("#ejercicio-progreso");
const numeroProgreso = new Intl.NumberFormat("es-CL", { maximumFractionDigits: 2 });
const metricasProgreso = { series: "Series", repeticiones: "Repeticiones", volumen: "Volumen (kg × rep)" };
let clientesProgreso = new Map();
let registrosHistorialProgreso = [];

async function leerPaginasProgreso(consulta) {
  const filas = [];
  const limite = 500;
  for (let desde = 0; ; desde += limite) {
    const { data, error } = await consulta().range(desde, desde + limite - 1);
    if (error) throw error;
    filas.push(...data);
    if (data.length < limite) return filas;
  }
}

function agruparProgreso(registros, periodo) {
  const grupos = new Map();
  for (const registro of registros) {
    const fecha = interpretarFechaRutina(registro.fecha);
    if (!fecha) continue;
    if (periodo === "semana") fecha.setUTCDate(fecha.getUTCDate() - (fecha.getUTCDay() + 6) % 7);
    const clave = fecha.toISOString().slice(0, 10);
    if (!grupos.has(clave)) grupos.set(clave, { series: 0, repeticiones: 0, volumen: 0, sumaCargas: 0, carga: 0 });
    const grupo = grupos.get(clave);
    const repeticiones = registro.series * registro.repeticiones;
    grupo.series += registro.series;
    grupo.repeticiones += repeticiones;
    grupo.volumen += repeticiones * registro.peso_kg;
    grupo.sumaCargas += registro.series * registro.peso_kg;
    grupo.carga = grupo.sumaCargas / grupo.series;
  }
  return grupos;
}

function textoProgreso(etiqueta, texto) {
  const nodo = document.createElement(etiqueta);
  nodo.textContent = texto;
  return nodo;
}

function cargarEjerciciosProgreso(conservar = false) {
  const anterior = conservar ? ejercicioProgreso.value : "";
  const registros = clientesProgreso.get(clienteProgreso.value)?.registros ?? [];
  const nombres = [...new Set(registros.map(({ nombreEjercicio }) => nombreEjercicio))].sort((a, b) => a.localeCompare(b, "es"));
  ejercicioProgreso.replaceChildren(new Option("Todos los ejercicios", ""), ...nombres.map((nombre) => new Option(nombre, nombre)));
  ejercicioProgreso.value = nombres.includes(anterior) ? anterior : "";
}

function pintarHistorialProgreso() {
  const fecha = fechaProgreso.value;
  const registros = fecha
    ? registrosHistorialProgreso.filter((registro) => registro.fecha === fecha)
    : registrosHistorialProgreso;
  const tabla = document.createElement("table");
  const cabecera = tabla.createTHead().insertRow();
  for (const titulo of ["Fecha", "Rutina", "Ejercicio", "Carga indicada", "Serie", "Reps. por serie", "Peso usado"]) {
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
      numeroProgreso.format(registro.repeticiones), `${numeroProgreso.format(registro.peso_kg)} kg`,
    ]) fila.insertCell().textContent = valor;
  }
  detalleHistorialProgreso.replaceChildren(tabla);
}

function compararSemanasProgreso(registros, hoy) {
  const actual = new Date(hoy);
  actual.setUTCDate(actual.getUTCDate() - (actual.getUTCDay() + 6) % 7);
  const anterior = new Date(actual);
  anterior.setUTCDate(anterior.getUTCDate() - 7);
  const previa = new Date(anterior);
  previa.setUTCDate(previa.getUTCDate() - 7);
  return [previa, anterior].map((inicio) => {
    const fin = new Date(inicio);
    fin.setUTCDate(fin.getUTCDate() + 7);
    const desde = inicio.toISOString().slice(0, 10);
    const hasta = fin.toISOString().slice(0, 10);
    const filas = registros.filter(({ fecha }) => fecha >= desde && fecha < hasta);
    return {
      inicio: desde,
      dias: new Set(filas.map(({ fecha }) => fecha)).size,
      ...agruparProgreso(filas, "semana").get(desde),
    };
  });
}

function compararCargaProgreso(registros) {
  const fechas = [...new Set(registros.map(({ fecha }) => fecha))].sort().reverse();
  if (fechas.length < 2) return null;
  const mejores = (fecha) => {
    const cargas = new Map();
    for (const registro of registros) {
      if (registro.fecha !== fecha) continue;
      const reps = registro.repeticiones;
      cargas.set(reps, Math.max(cargas.get(reps) ?? 0, Number(registro.peso_kg)));
    }
    return cargas;
  };
  const reciente = mejores(fechas[0]);
  const anterior = mejores(fechas[1]);
  const comparables = [...reciente.keys()].filter((reps) => anterior.has(reps)).sort((a, b) => b - a);
  return comparables.map((reps) => ({ reps, anterior: anterior.get(reps), reciente: reciente.get(reps) }));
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
    if (nivel < 0) continue;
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

function pintarCurvaProgreso(fechas, grupo, metrica, maximo, titulo) {
  const nodo = (etiqueta, atributos) => {
    const elemento = document.createElementNS("http://www.w3.org/2000/svg", etiqueta);
    for (const [clave, valor] of Object.entries(atributos)) elemento.setAttribute(clave, valor);
    return elemento;
  };
  const svg = nodo("svg", { viewBox: "0 0 640 220", width: "100%", role: "img", "aria-label": titulo });
  const primero = Date.parse(fechas[0]);
  const lapso = Date.parse(fechas.at(-1)) - primero;
  const puntos = fechas.map((fecha) => [
    lapso ? 66 + (Date.parse(fecha) - primero) / lapso * 548 : 340,
    180 - grupo.get(fecha)[metrica] / maximo * 152,
  ]);
  for (const fraccion of [0, 0.5, 1]) {
    const y = 180 - fraccion * 152;
    svg.append(nodo("line", { x1: 66, x2: 614, y1: y, y2: y, stroke: "#eed4e1" }));
    const texto = nodo("text", { x: 60, y: y + 4, "text-anchor": "end", "font-size": 11, fill: "currentColor" });
    texto.textContent = numeroProgreso.format(maximo * fraccion);
    svg.append(texto);
  }
  svg.append(nodo("polyline", { points: puntos.map((punto) => punto.join(",")).join(" "), fill: "none", stroke: "#a51858", "stroke-width": 3 }));
  puntos.forEach(([cx, cy], indice) => {
    const punto = nodo("circle", { cx, cy, r: 4, fill: "#a51858" });
    const detalle = nodo("title", {});
    detalle.textContent = `${fechas[indice]} · ${numeroProgreso.format(grupo.get(fechas[indice])[metrica])}`;
    punto.append(detalle);
    svg.append(punto);
  });
  for (const [indice, ancla] of [[0, "start"], ...(lapso ? [[fechas.length - 1, "end"]] : [])]) {
    const fecha = nodo("text", { x: puntos[indice][0], y: 204, "text-anchor": lapso ? ancla : "middle", "font-size": 12, fill: "currentColor" });
    fecha.textContent = fechas[indice];
    svg.append(fecha);
  }
  return svg;
}

function pintarAnalisisProgreso(registros, ejercicio) {
  const lista = document.createElement("ul");
  const [previa, ultima] = compararSemanasProgreso(registros, fechaActualEnChile());
  const semanas = `Semanas del ${fechaInicioRutina(previa.inicio)} y del ${fechaInicioRutina(ultima.inicio)}`;
  if (previa.dias && ultima.dias) {
    const cambio = ultima.series - previa.series;
    lista.append(textoProgreso("li", `${semanas}: ${previa.dias} → ${ultima.dias} días registrados y ${previa.series} → ${ultima.series} series. ${cambio === 0 ? "Se mantuvo el número de series." : `Se registraron ${Math.abs(cambio)} series ${cambio > 0 ? "más" : "menos"}.`}`));
    lista.append(textoProgreso("li", `En esas semanas, las repeticiones pasaron de ${numeroProgreso.format(previa.repeticiones)} a ${numeroProgreso.format(ultima.repeticiones)} y el volumen registrado de ${numeroProgreso.format(previa.volumen)} a ${numeroProgreso.format(ultima.volumen)} kg × rep.`));
  } else {
    lista.append(textoProgreso("li", `${semanas}: ${previa.dias} → ${ultima.dias} días registrados. Hace falta historial en ambas semanas para comparar.`));
  }
  if (ejercicio) {
    const cargas = compararCargaProgreso(registros);
    if (cargas?.length) {
      for (const { reps, anterior, reciente } of cargas) {
        lista.append(textoProgreso("li", `Últimos dos días del ejercicio: a ${reps} repeticiones, el mayor peso registrado pasó de ${numeroProgreso.format(anterior)} a ${numeroProgreso.format(reciente)} kg.`));
      }
    } else {
      lista.append(textoProgreso("li", "Para comparar la carga hacen falta dos días del ejercicio con alguna serie que tenga las mismas repeticiones."));
    }
  } else {
    lista.append(textoProgreso("li", "Elige un ejercicio para comparar el peso usado a las mismas repeticiones en sus dos últimos días registrados."));
  }
  analisisProgreso.replaceChildren(textoProgreso("h2", "Lectura del entrenamiento"), lista,
    textoProgreso("p", "Los resultados describen lo registrado. La carga, por sí sola, no indica cómo se sintió la sesión ni cuánto músculo ganó la persona."));
  if (ejercicio) {
    const referencias = referenciasCargaProgreso(registros);
    const detalle = document.createElement("ul");
    for (const { nivel, repeticiones, dias, peso, min, max } of referencias) {
      const etiqueta = `${nivelesCargaRutina[nivel]} (${nivel}) · ${repeticiones} rep`;
      detalle.append(textoProgreso("li", dias >= 2
        ? `${etiqueta}: referencia de ${numeroProgreso.format(peso)} kg, rango observado de ${numeroProgreso.format(min)} a ${numeroProgreso.format(max)} kg en ${dias} días.`
        : `${etiqueta}: ${numeroProgreso.format(peso)} kg en un solo día. Aún falta una segunda fecha para estimar la referencia.`));
    }
    analisisProgreso.append(textoProgreso("h3", "Referencia de carga por ejercicio"),
      textoProgreso("p", "Se usa la mediana de los pesos por día para el mismo nivel indicado y las mismas repeticiones. Solo entran las series guardadas con su indicación original."),
      referencias.length ? detalle : textoProgreso("p", "Aún no hay series con la carga indicada guardada en este ejercicio."));
  }
  analisisProgreso.hidden = false;
}

function pintarProgreso() {
  panelesProgreso.replaceChildren();
  graficoProgreso.replaceChildren();
  graficoProgreso.hidden = true;
  analisisProgreso.hidden = true;
  historialProgreso.hidden = true;
  const ejercicio = ejercicioProgreso.value;
  metricaProgreso.querySelector('[value="carga"]').disabled = !ejercicio;
  if (!ejercicio && metricaProgreso.value === "carga") metricaProgreso.value = "series";
  const cliente = clientesProgreso.get(clienteProgreso.value);
  if (!cliente) {
    if (clientesProgreso.size) estadoProgreso.textContent = "Selecciona un cliente para ver sus entrenamientos.";
    return;
  }
  const periodo = periodoProgreso.value;
  const metrica = metricaProgreso.value;
  const registros = ejercicio ? cliente.registros.filter((registro) => registro.nombreEjercicio === ejercicio) : cliente.registros;
  const dias = agruparProgreso(registros, "dia");
  const grupo = periodo === "dia" ? dias : agruparProgreso(registros, periodo);
  const etiquetaMetrica = metrica === "carga" ? "Carga media (kg por serie)" : metricasProgreso[metrica];
  const panel = document.createElement("article");
  panel.className = "panel";
  panel.append(textoProgreso("h2", cliente.nombre));
  const ficha = clientes.find((ficha) => valorFicha(ficha, "correo")?.trim().toLowerCase() === clienteProgreso.value);
  const datosFicha = [ficha?.peso && `Peso corporal: ${ficha.peso} kg`, ficha?.estatura && `Estatura: ${ficha.estatura} cm`].filter(Boolean);
  if (datosFicha.length) panel.append(textoProgreso("p", `Datos de la ficha · ${datosFicha.join(" · ")}`));
  panel.append(textoProgreso("p", `${dias.size} días con entrenamiento registrado`));
  for (const [clave, etiqueta] of Object.entries(metricasProgreso)) {
    const total = [...dias.values()].reduce((suma, dia) => suma + dia[clave], 0);
    panel.append(textoProgreso("p", `${etiqueta}: ${numeroProgreso.format(total)}`));
  }
  panelesProgreso.append(panel);
  const fechas = [...grupo.keys()].sort();
  estadoProgreso.textContent = fechas.length ? "" : "Todavía no hay entrenamientos registrados para esta selección.";
  if (!fechas.length) return;
  pintarAnalisisProgreso(registros, ejercicio);
  const maximo = fechas.reduce((max, fecha) => Math.max(max, grupo.get(fecha)[metrica]), 1);
  const tabla = document.createElement("table");
  const cabecera = tabla.createTHead().insertRow();
  for (const titulo of [periodo === "semana" ? "Semana del" : "Fecha", etiquetaMetrica]) {
    const encabezado = textoProgreso("th", titulo);
    encabezado.scope = "col";
    cabecera.append(encabezado);
  }
  const cuerpo = tabla.createTBody();
  for (const fecha of fechas) {
    const fila = cuerpo.insertRow();
    const etiqueta = textoProgreso("th", fechaInicioRutina(fecha));
    etiqueta.scope = "row";
    fila.append(etiqueta);
    const valor = grupo.get(fecha)[metrica];
    const celda = fila.insertCell();
    const barra = document.createElement("div");
    barra.className = "barra-progreso";
    barra.style.width = `${valor / maximo * 100}%`;
    barra.setAttribute("aria-hidden", "true");
    celda.append(textoProgreso("span", numeroProgreso.format(valor)), barra);
  }
  const tituloGrafico = `${etiquetaMetrica} por ${periodo === "dia" ? "día" : "semana"}`;
  graficoProgreso.append(textoProgreso("h2", tituloGrafico), pintarCurvaProgreso(fechas, grupo, metrica, maximo, tituloGrafico),
    textoProgreso("p", "Cada punto representa un período con registros."), tabla);
  graficoProgreso.hidden = false;
  registrosHistorialProgreso = registros;
  const fechaElegida = fechaProgreso.value;
  const fechasHistorial = [...dias.keys()].sort().reverse();
  fechaProgreso.replaceChildren(new Option("Todas las fechas", ""),
    ...fechasHistorial.map((fecha) => new Option(fechaInicioRutina(fecha), fecha)));
  fechaProgreso.value = fechasHistorial.includes(fechaElegida) ? fechaElegida : "";
  pintarHistorialProgreso();
  historialProgreso.hidden = false;
}

async function cargarProgreso() {
  if (actualizarProgreso.disabled) return;
  actualizarProgreso.disabled = true;
  estadoProgreso.textContent = "Cargando entrenamientos…";
  try {
    const servicio = await obtenerSupabaseRutinas("administrador");
    const [rutinas, registros] = await Promise.all([
      leerPaginasProgreso(() => servicio.from("rutinas_publicadas").select("numero,correo,nombre,semana").order("numero")),
      leerPaginasProgreso(() => servicio.from("registros_entrenamiento").select("rutina,fecha,ejercicio,numero_serie,series,repeticiones,peso_kg,carga_indicada")
        .order("usuario").order("rutina").order("fecha").order("ejercicio").order("numero_serie")),
    ]);
    clientesProgreso = new Map();
    const porRutina = new Map();
    for (const { numero, correo, nombre, semana } of rutinas) {
      if (!clientesProgreso.has(correo)) clientesProgreso.set(correo, { nombre: nombre?.trim() || "Cliente sin nombre", registros: [] });
      const ejercicios = new Map();
      for (const [dia] of diasDeportista) {
        const lista = semana?.[dia];
        if (!Array.isArray(lista)) continue;
        clavesEjerciciosRutina(dia, lista).forEach((clave, indice) => ejercicios.set(clave, lista[indice]));
      }
      porRutina.set(numero, {
        cliente: clientesProgreso.get(correo), ejercicios,
        nombreRutina: semana?._plan?.titulo || `Rutina ${numero}`,
      });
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
      const nombreEjercicio = nombre ? [nombre, equipo].filter(Boolean).join(" · ") : `Ejercicio sin nombre (${registro.ejercicio})`;
      plan.cliente.registros.push({ ...registro, nombreEjercicio, nombreRutina: plan.nombreRutina, cargaIndicada: ejercicio?.peso });
    }
    const opciones = [...clientesProgreso].sort((a, b) => a[1].nombre.localeCompare(b[1].nombre, "es"));
    const anterior = clienteProgreso.value;
    clienteProgreso.replaceChildren(new Option("Selecciona un cliente", ""),
      ...opciones.map(([correo, cliente]) => new Option(cliente.nombre, correo)));
    if (clientesProgreso.has(anterior)) clienteProgreso.value = anterior;
    if (!clienteProgreso.value) clienteProgreso.value = opciones.find(([, cliente]) => cliente.registros.length)?.[0] ?? opciones[0]?.[0] ?? "";
    estadoProgreso.textContent = opciones.length ? "" : "Todavía no hay clientes con rutinas publicadas.";
    cargarEjerciciosProgreso(clienteProgreso.value === anterior);
    pintarProgreso();
  } catch {
    estadoProgreso.textContent = "No se pudo cargar el seguimiento. Revisa la conexión y la configuración de Supabase.";
  } finally {
    actualizarProgreso.disabled = false;
  }
}

actualizarProgreso.addEventListener("click", cargarProgreso);
clienteProgreso.addEventListener("change", () => {
  fechaProgreso.value = "";
  cargarEjerciciosProgreso();
  pintarProgreso();
});
fechaProgreso.addEventListener("change", pintarHistorialProgreso);
for (const selector of [ejercicioProgreso, periodoProgreso, metricaProgreso]) {
  selector.addEventListener("change", pintarProgreso);
}
