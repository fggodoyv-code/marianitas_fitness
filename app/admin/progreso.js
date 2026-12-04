const clienteProgreso = document.querySelector("#cliente-progreso");
const periodoProgreso = document.querySelector("#periodo-progreso");
const metricaProgreso = document.querySelector("#metrica-progreso");
const actualizarProgreso = document.querySelector("#actualizar-progreso");
const estadoProgreso = document.querySelector("#estado-progreso");
const panelesProgreso = document.querySelector("#paneles-progreso");
const graficoProgreso = document.querySelector("#grafico-progreso");
const numeroProgreso = new Intl.NumberFormat("es-CL", { maximumFractionDigits: 2 });
const metricasProgreso = { series: "Series", repeticiones: "Repeticiones", volumen: "Volumen (kg × rep)" };
let clientesProgreso = new Map();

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
    if (!grupos.has(clave)) grupos.set(clave, { series: 0, repeticiones: 0, volumen: 0 });
    const grupo = grupos.get(clave);
    const repeticiones = registro.series * registro.repeticiones;
    grupo.series += registro.series;
    grupo.repeticiones += repeticiones;
    grupo.volumen += repeticiones * registro.peso_kg;
  }
  return grupos;
}

function textoProgreso(etiqueta, texto) {
  const nodo = document.createElement(etiqueta);
  nodo.textContent = texto;
  return nodo;
}

function pintarProgreso() {
  panelesProgreso.replaceChildren();
  graficoProgreso.replaceChildren();
  graficoProgreso.hidden = true;
  const cliente = clientesProgreso.get(clienteProgreso.value);
  if (!cliente) {
    if (clientesProgreso.size) estadoProgreso.textContent = "Selecciona un cliente para ver sus entrenamientos.";
    return;
  }
  const periodo = periodoProgreso.value;
  const metrica = metricaProgreso.value;
  const dias = agruparProgreso(cliente.registros, "dia");
  const grupo = periodo === "dia" ? dias : agruparProgreso(cliente.registros, periodo);
  const panel = document.createElement("article");
  panel.className = "panel";
  panel.append(textoProgreso("h2", cliente.nombre));
  panel.append(textoProgreso("p", `${dias.size} días con entrenamiento registrado`));
  for (const [clave, etiqueta] of Object.entries(metricasProgreso)) {
    const total = [...dias.values()].reduce((suma, dia) => suma + dia[clave], 0);
    panel.append(textoProgreso("p", `${etiqueta}: ${numeroProgreso.format(total)}`));
  }
  panelesProgreso.append(panel);
  const fechas = [...grupo.keys()].sort().reverse();
  estadoProgreso.textContent = fechas.length ? "" : "Todavía no hay entrenamientos registrados para esta selección.";
  if (!fechas.length) return;
  const maximo = fechas.reduce((max, fecha) => Math.max(max, grupo.get(fecha)[metrica]), 1);
  const tabla = document.createElement("table");
  const cabecera = tabla.createTHead().insertRow();
  for (const titulo of [periodo === "semana" ? "Semana del" : "Fecha", metricasProgreso[metrica]]) {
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
  graficoProgreso.append(textoProgreso("h2", `${metricasProgreso[metrica]} por ${periodo === "dia" ? "día" : "semana"}`), tabla);
  graficoProgreso.hidden = false;
}

async function cargarProgreso() {
  if (actualizarProgreso.disabled) return;
  actualizarProgreso.disabled = true;
  estadoProgreso.textContent = "Cargando entrenamientos…";
  try {
    const servicio = await obtenerSupabaseRutinas("administrador");
    const [rutinas, registros] = await Promise.all([
      leerPaginasProgreso(() => servicio.from("rutinas_publicadas").select("numero,correo,nombre").order("numero")),
      leerPaginasProgreso(() => servicio.from("registros_entrenamiento").select("rutina,fecha,series,repeticiones,peso_kg")
        .order("usuario").order("rutina").order("fecha").order("ejercicio").order("numero_serie")),
    ]);
    clientesProgreso = new Map();
    const porRutina = new Map();
    for (const { numero, correo, nombre } of rutinas) {
      if (!clientesProgreso.has(correo)) clientesProgreso.set(correo, { nombre: nombre?.trim() || "Cliente sin nombre", registros: [] });
      porRutina.set(numero, clientesProgreso.get(correo));
    }
    for (const registro of registros) porRutina.get(registro.rutina)?.registros.push(registro);
    const opciones = [...clientesProgreso].sort((a, b) => a[1].nombre.localeCompare(b[1].nombre, "es"));
    const anterior = clienteProgreso.value;
    clienteProgreso.replaceChildren(new Option("Selecciona un cliente", ""),
      ...opciones.map(([correo, cliente]) => new Option(cliente.nombre, correo)));
    if (clientesProgreso.has(anterior)) clienteProgreso.value = anterior;
    if (!clienteProgreso.value) clienteProgreso.value = opciones.find(([, cliente]) => cliente.registros.length)?.[0] ?? opciones[0]?.[0] ?? "";
    estadoProgreso.textContent = opciones.length ? "" : "Todavía no hay clientes con rutinas publicadas.";
    pintarProgreso();
  } catch {
    estadoProgreso.textContent = "No se pudo cargar el seguimiento. Revisa la conexión y la configuración de Supabase.";
  } finally {
    actualizarProgreso.disabled = false;
  }
}

actualizarProgreso.addEventListener("click", cargarProgreso);
for (const selector of [clienteProgreso, periodoProgreso, metricaProgreso]) {
  selector.addEventListener("change", pintarProgreso);
}
