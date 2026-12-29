const zonasPulso = [
  { nombre: "Bajo zona 1", desde: 0 }, { nombre: "Zona 1, muy suave", desde: 0.5 }, { nombre: "Zona 2, suave", desde: 0.6 },
  { nombre: "Zona 3, moderada", desde: 0.7 }, { nombre: "Zona 4, intensa", desde: 0.8 }, { nombre: "Zona 5, máxima", desde: 0.9 },
];

// Agrupa las lecturas en pasos iguales. Un tramo sin lecturas queda vacío: no se inventa pulso.
function resumirMuestrasPulso(muestras, inicio) {
  const duracion = Math.min(86_400, muestras.at(-1)[0] - inicio + 1);
  const paso = Math.max(5, Math.ceil(duracion / 2000));
  const grupos = Array.from({ length: Math.ceil(duracion / paso) }, () => []);
  for (const [hora, pulso] of muestras) grupos[Math.floor((hora - inicio) / paso)]?.push(pulso);
  // El reloj puede guardar una lectura cada varios segundos: se mantiene hasta 15 segundos.
  const valores = [];
  let ultimo = null;
  let antiguedad = Infinity;
  for (const grupo of grupos) {
    if (grupo.length) {
      ultimo = Math.round(grupo.reduce((suma, pulso) => suma + pulso, 0) / grupo.length);
      antiguedad = 0;
    } else antiguedad += paso;
    valores.push(antiguedad <= 15 ? ultimo : null);
  }
  const validos = valores.filter((valor) => valor !== null);
  return {
    duracion, curva: { paso, valores }, pulsoMedio: Math.round(validos.reduce((suma, valor) => suma + valor, 0) / validos.length),
    pulsoMax: muestras.reduce((maximo, [, pulso]) => Math.max(maximo, pulso), 0),
  };
}

function indiceZonaPulso(pulso, referencia) {
  return zonasPulso.findLastIndex(({ desde }) => pulso >= referencia * desde);
}

function segundosPorZona({ paso, valores }, referencia) {
  const zonas = zonasPulso.map(() => 0);
  for (const valor of valores) if (valor !== null) zonas[indiceZonaPulso(valor, referencia)] += paso;
  return zonas;
}

// Fórmula de Tanaka. Es una referencia por edad y puede alejarse 10 o más pulsaciones del valor real.
function pulsoMaximoPorEdad(edad) {
  return Math.round(208 - 0.7 * edad);
}

// Pulso más alto alrededor de cada serie y cuánto baja en el minuto siguiente.
function pulsoPorEjercicio(marcas, { inicio, curva }) {
  const partida = Date.parse(inicio) / 1000;
  const ordenadas = [...marcas].sort((a, b) => a.fin - b.fin);
  const entre = (desde, hasta) => curva.valores.slice(
    Math.max(0, Math.floor((desde - partida) / curva.paso)), Math.max(0, Math.ceil((hasta - partida) / curva.paso)),
  ).filter((valor) => valor !== null);
  const ejercicios = new Map();
  ordenadas.forEach(({ nombre, fin }, indice) => {
    const anterior = ordenadas[indice - 1]?.fin ?? -Infinity;
    const siguiente = ordenadas[indice + 1]?.fin ?? Infinity;
    const lecturas = entre(Math.max(anterior, fin - 120), Math.min(siguiente, fin + 15));
    if (!lecturas.length) return;
    const pico = Math.max(...lecturas);
    const despues = siguiente > fin + 65 ? entre(fin + 55, fin + 65) : [];
    if (!ejercicios.has(nombre)) ejercicios.set(nombre, { nombre, series: 0, picos: [], bajadas: [] });
    const ejercicio = ejercicios.get(nombre);
    ejercicio.series += 1;
    ejercicio.picos.push(pico);
    if (despues.length) ejercicio.bajadas.push(pico - despues.reduce((suma, valor) => suma + valor, 0) / despues.length);
  });
  const media = (valores) => valores.length ? Math.round(valores.reduce((suma, valor) => suma + valor, 0) / valores.length) : null;
  return [...ejercicios.values()].map(({ nombre, series, picos, bajadas }) => ({ nombre, series, pico: Math.max(...picos), bajada: media(bajadas) }));
}

function resumenPulso({ pulso_medio, pulso_max }) {
  return `Pulso medio ${pulso_medio}, máximo ${pulso_max}`;
}

function svgPulso(etiqueta, atributos) {
  const nodo = document.createElementNS("http://www.w3.org/2000/svg", etiqueta);
  for (const [clave, valor] of Object.entries(atributos)) nodo.setAttribute(clave, valor);
  return nodo;
}

function dibujarCurvaPulso(lienzo, lectura, { curva: { paso, valores }, pulso_referencia, inicio }, marcas) {
  const ancho = Math.max(260, lienzo.clientWidth);
  const izquierda = 38;
  const validos = valores.filter((valor) => valor !== null);
  const minimo = Math.max(30, Math.min(...validos) - 8);
  const maximo = Math.max(...validos) + 8;
  const x = (indice) => izquierda + indice / Math.max(1, valores.length - 1) * (ancho - izquierda - 8);
  const y = (pulso) => 170 - (pulso - minimo) / (maximo - minimo) * 160;
  const svg = svgPulso("svg", { width: ancho, height: 200, role: "img", "aria-label": `Pulso durante el entrenamiento, de ${Math.min(...validos)} a ${Math.max(...validos)} pulsaciones` });
  const limites = zonasPulso.slice(1).map(({ desde }, indice) => ({ pulso: Math.round(pulso_referencia * desde), texto: `Z${indice + 1}` }))
    .filter(({ pulso }) => pulso > minimo && pulso < maximo);
  for (const { pulso, texto } of limites) {
    svg.append(svgPulso("line", { x1: izquierda, x2: ancho - 8, y1: y(pulso), y2: y(pulso), class: "guia-pulso" }));
    const nodo = svgPulso("text", { x: izquierda - 6, y: y(pulso) + 4, "text-anchor": "end" });
    nodo.textContent = `${pulso}`;
    const zona = svgPulso("text", { x: ancho - 10, y: y(pulso) - 4, "text-anchor": "end" });
    zona.textContent = texto;
    svg.append(nodo, zona);
  }
  let trazo = "";
  valores.forEach((valor, indice) => {
    if (valor !== null) trazo += `${indice === 0 || valores[indice - 1] === null ? "M" : "L"}${x(indice).toFixed(1)} ${y(valor).toFixed(1)}`;
  });
  svg.append(svgPulso("path", { d: trazo, class: "linea-pulso" }));
  const partida = Date.parse(inicio) / 1000;
  for (const { fin } of marcas) {
    const indice = (fin - partida) / paso;
    if (indice >= 0 && indice < valores.length) svg.append(svgPulso("line", { x1: x(indice), x2: x(indice), y1: 172, y2: 180, class: "marca-serie-pulso" }));
  }
  for (const [indice, ancla] of [[0, "start"], [valores.length - 1, "end"]]) {
    const nodo = svgPulso("text", { x: x(indice), y: 196, "text-anchor": ancla });
    nodo.textContent = `${Math.round(indice * paso / 60)} min`;
    svg.append(nodo);
  }
  const cursor = svgPulso("line", { y1: 10, y2: 172, class: "cursor-pulso", visibility: "hidden" });
  svg.append(cursor);
  const inicial = lectura.textContent;
  const mover = (evento) => {
    const indice = Math.min(valores.length - 1, Math.max(0, Math.round((evento.clientX - svg.getBoundingClientRect().left - izquierda) / (ancho - izquierda - 8) * (valores.length - 1))));
    cursor.setAttribute("x1", x(indice));
    cursor.setAttribute("x2", x(indice));
    cursor.setAttribute("visibility", "visible");
    lectura.textContent = `Minuto ${Math.floor(indice * paso / 60)}: ${valores[indice] === null ? "sin lectura" : `${valores[indice]} pulsaciones`}`;
  };
  svg.addEventListener("pointermove", mover);
  svg.addEventListener("pointerdown", mover);
  svg.addEventListener("pointerleave", () => {
    cursor.setAttribute("visibility", "hidden");
    lectura.textContent = inicial;
  });
  lienzo.replaceChildren(svg);
}

function barraZonasPulso(zonas) {
  const total = zonas.reduce((suma, segundos) => suma + segundos, 0) || 1;
  const contenedor = document.createElement("div");
  const barra = document.createElement("div");
  barra.className = "barra-zonas-pulso";
  barra.setAttribute("aria-hidden", "true");
  const lista = document.createElement("ul");
  lista.className = "lista-zonas-pulso";
  zonas.forEach((segundos, indice) => {
    if (!segundos) return;
    const tramo = document.createElement("span");
    tramo.className = `zona-pulso-${indice}`;
    tramo.style.flexGrow = segundos / total;
    barra.append(tramo);
    const fila = document.createElement("li");
    const muestra = document.createElement("span");
    muestra.className = `zona-pulso-${indice}`;
    muestra.setAttribute("aria-hidden", "true");
    const minutos = Math.round(segundos / 60);
    fila.append(muestra, `${zonasPulso[indice].nombre}: ${minutos < 1 ? "menos de 1" : minutos} min`);
    lista.append(fila);
  });
  contenedor.append(barra, lista);
  return contenedor;
}

// Bloque plegable que comparten la clienta y la entrenadora. La curva se pide al abrirlo.
function detallePulsoSesion(servicio, sesion, pulso) {
  const detalle = document.createElement("details");
  detalle.className = "detalle-pulso";
  detalle.append(textoProgreso("summary", `${resumenPulso(pulso)}. Ver detalle`));
  const contenido = document.createElement("div");
  detalle.append(contenido);
  detalle.addEventListener("toggle", async () => {
    if (!detalle.open || contenido.childElementCount) return;
    contenido.append(textoProgreso("p", "Cargando pulso…"));
    try {
      const [curva, marcas] = await Promise.all([
        servicio.from("pulso_sesiones").select("curva").eq("sesion", sesion.id).single(),
        servicio.from("sesiones_entrenamiento").select("marcas").eq("id", sesion.id).single(),
      ]);
      if (curva.error || marcas.error) throw curva.error ?? marcas.error;
      const datos = { ...pulso, curva: curva.data.curva };
      const series = marcas.data.marcas ?? [];
      const lectura = textoProgreso("p", `Pasa por la curva para ver el pulso en cada minuto.${series.length ? " Las marcas de abajo señalan el fin de cada serie." : ""}`);
      lectura.className = "dato-pulso";
      const lienzo = document.createElement("div");
      lienzo.className = "curva-pulso";
      contenido.replaceChildren(lectura, lienzo, barraZonasPulso(pulso.zonas));
      dibujarCurvaPulso(lienzo, lectura, datos, series);
      const ejercicios = pulsoPorEjercicio(series, datos);
      if (ejercicios.length) {
        const lista = document.createElement("ul");
        lista.className = "ejercicios-pulso";
        lista.append(...ejercicios.map(({ nombre, pico, bajada }) => textoProgreso("li",
          `${nombre}: hasta ${pico} pulsaciones${bajada === null ? "" : bajada > 0 ? `, baja ${bajada} en un minuto de descanso` : ", sin bajar en el primer minuto de descanso"}`)));
        contenido.append(textoProgreso("h4", "Pulso por ejercicio"), lista);
      }
      const nota = textoProgreso("p", `Zonas calculadas con un pulso máximo de ${pulso.pulso_referencia}. En ejercicios con pesas, el pulso de muñeca puede fallar o reaccionar tarde. No sirve para evaluar la salud del corazón.`);
      nota.className = "nota-pulso";
      contenido.append(nota);
    } catch {
      contenido.replaceChildren(textoProgreso("p", "No se pudo cargar el pulso. Cierra y vuelve a abrir este detalle."));
      detalle.addEventListener("toggle", () => contenido.replaceChildren(), { once: true });
    }
  });
  return detalle;
}
