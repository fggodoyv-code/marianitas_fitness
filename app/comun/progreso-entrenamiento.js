const numeroProgreso = new Intl.NumberFormat("es-CL", { maximumFractionDigits: 2 });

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

function textoMedidaSerie({ segundos, repeticiones }) {
  return segundos ? textoSegundos(segundos) : `${repeticiones} rep`;
}

// Las series por tiempo suman series, pero no repeticiones ni volumen.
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
