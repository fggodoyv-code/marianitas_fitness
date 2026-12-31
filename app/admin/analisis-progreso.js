// Cálculos del panel de Progreso. Las fechas usan el formato AAAA-MM-DD y las semanas empiezan el lunes.
const gruposZonas = {
  Pecho: ["Pecho"], Espalda: ["Espalda", "Dorsales", "Trapecio", "Lumbares"], Hombros: ["Hombros"],
  Brazos: ["Brazos", "Bíceps", "Tríceps", "Antebrazos"], Abdomen: ["Abdomen", "Oblicuos"], Glúteos: ["Glúteos"],
  Piernas: ["Piernas", "Cuádriceps", "Isquiotibiales", "Pantorrillas"], Cardio: ["Cardio"],
};

function moverFecha(fecha, dias) {
  const destino = interpretarFechaRutina(fecha);
  destino.setUTCDate(destino.getUTCDate() + dias);
  return destino.toISOString().slice(0, 10);
}

function lunesDeFecha(fecha) {
  return moverFecha(fecha, -(interpretarFechaRutina(fecha).getUTCDay() + 6) % 7);
}

function diasEntreFechas(desde, hasta) {
  return Math.round((interpretarFechaRutina(hasta) - interpretarFechaRutina(desde)) / milisegundosDia);
}

function promedio(valores) {
  return valores.reduce((suma, valor) => suma + valor, 0) / valores.length;
}

// Fechas con ejercicios según los planes publicados, hasta hoy.
function fechasPlanificadas(rutinas, hoy) {
  const fechas = new Set();
  for (const { semana } of rutinas) {
    const { inicio, semanas } = semana?._plan ?? {};
    const fin = calcularFinRutina(inicio, semanas)?.toISOString().slice(0, 10);
    if (!fin) continue;
    for (let fecha = inicio; fecha <= fin && fecha <= hoy; fecha = moverFecha(fecha, 1)) {
      const [dia] = diasDeportista[(interpretarFechaRutina(fecha).getUTCDay() + 6) % 7];
      if (diaConEntrenamiento(semana, dia)) fechas.add(fecha);
    }
  }
  return fechas;
}

function sumarRegistros(registros) {
  const total = { series: 0, repeticiones: 0, volumen: 0, fechas: new Set() };
  for (const { fecha, series, repeticiones, peso_kg } of registros) {
    total.series += series;
    total.repeticiones += series * repeticiones;
    total.volumen += series * repeticiones * Number(peso_kg);
    total.fechas.add(fecha);
  }
  return total;
}

// La última semana de la lista es la actual, que todavía está en curso.
function semanasProgreso(registros, planificadas, hoy, cantidad) {
  const actual = lunesDeFecha(hoy);
  const porSemana = new Map();
  for (const registro of registros) {
    const lunes = lunesDeFecha(registro.fecha);
    if (!porSemana.has(lunes)) porSemana.set(lunes, []);
    porSemana.get(lunes).push(registro);
  }
  return Array.from({ length: cantidad }, (_, posicion) => {
    const inicio = moverFecha(actual, (posicion - cantidad + 1) * 7);
    const fin = moverFecha(inicio, 6);
    const { series, repeticiones, volumen, fechas } = sumarRegistros(porSemana.get(inicio) ?? []);
    return {
      inicio, series, repeticiones, volumen, sesiones: fechas.size, enCurso: inicio === actual,
      planificadas: [...planificadas].filter((fecha) => fecha >= inicio && fecha <= fin).length,
    };
  });
}

// Una sesión hecha otro día de la misma semana también cuenta, pero las extra no compensan otra semana.
function cumplimientoSemanas(semanas) {
  const planificadas = semanas.reduce((suma, semana) => suma + semana.planificadas, 0);
  if (!planificadas) return null;
  const hechas = semanas.reduce((suma, semana) => suma + Math.min(semana.sesiones, semana.planificadas), 0);
  return { hechas, planificadas, porcentaje: Math.round(hechas / planificadas * 100) };
}

function cambioVolumen(completas) {
  const recientes = completas.slice(-4);
  const previas = completas.slice(-8, -4);
  const conDatos = (semanas) => semanas.filter(({ volumen }) => volumen > 0).length;
  if (conDatos(recientes) < 2 || conDatos(previas) < 2) return null;
  const antes = promedio(previas.map(({ volumen }) => volumen));
  const ahora = promedio(recientes.map(({ volumen }) => volumen));
  return { antes, ahora, porcentaje: Math.round((ahora / antes - 1) * 100) };
}

function semanasSeguidas(semanas) {
  let seguidas = 0;
  for (const semana of [...semanas].reverse()) {
    if (semana.sesiones) seguidas += 1;
    else if (!semana.enCurso) break;
  }
  return seguidas;
}

function rutinaPublicadaVigente(rutinas, hoy) {
  return rutinas.find(({ semana }) => {
    const { inicio, semanas } = semana?._plan ?? {};
    const fin = calcularFinRutina(inicio, semanas)?.toISOString().slice(0, 10);
    return fin && inicio <= hoy && hoy <= fin;
  });
}

function analizarCliente({ registros, rutinas }, hoy) {
  const planificadas = fechasPlanificadas(rutinas, hoy);
  const semanas = semanasProgreso(registros, planificadas, hoy, 53);
  const completas = semanas.slice(0, -1);
  const ultima = registros.reduce((maxima, { fecha }) => fecha > maxima ? fecha : maxima, "");
  const analisis = {
    planificadas, semanas, ultima, diasSinEntrenar: ultima ? diasEntreFechas(ultima, hoy) : null,
    cumplimiento: cumplimientoSemanas(completas.slice(-4)), volumen: cambioVolumen(completas),
    seguidas: semanasSeguidas(semanas), vigente: rutinaPublicadaVigente(rutinas, hoy),
  };
  return { ...analisis, estado: estadoAnalisis(analisis) };
}

// El orden indica la prioridad con que conviene mirar cada caso.
function estadoAnalisis({ vigente, diasSinEntrenar, cumplimiento, planificadas }) {
  if (vigente && planificadas.size >= 2 && (diasSinEntrenar === null || diasSinEntrenar >= 10)) {
    return { prioridad: 0, color: "rojo", texto: diasSinEntrenar === null ? "Aún no registra" : `${diasSinEntrenar} días sin registrar` };
  }
  if (!vigente) return { prioridad: 1, color: "gris", texto: "Sin rutina vigente" };
  if (cumplimiento && cumplimiento.porcentaje < 60) return { prioridad: 2, color: "amarillo", texto: "Cumplimiento bajo" };
  if (diasSinEntrenar === null) return { prioridad: 3, color: "gris", texto: "Recién empieza" };
  return { prioridad: 4, color: "verde", texto: "Al día" };
}

// Fórmula de Epley. Con más de 12 repeticiones la estimación deja de ser útil.
function fuerzaEstimada(peso, repeticiones) {
  if (!(peso > 0) || !repeticiones || repeticiones > 12) return null;
  return repeticiones === 1 ? peso : peso * (1 + repeticiones / 30);
}

const medidasEjercicio = {
  fuerza: { nombre: "Fuerza estimada", unidad: "kg" },
  peso: { nombre: "Mayor peso", unidad: "kg" },
  repeticiones: { nombre: "Más repeticiones en una serie", unidad: "rep" },
  segundos: { nombre: "Más tiempo en una serie", unidad: "s" },
};

function analizarEjercicios(registros) {
  const grupos = new Map();
  for (const registro of registros) {
    if (!grupos.has(registro.nombreEjercicio)) grupos.set(registro.nombreEjercicio, new Map());
    const dias = grupos.get(registro.nombreEjercicio);
    if (!dias.has(registro.fecha)) dias.set(registro.fecha, []);
    dias.get(registro.fecha).push(registro);
  }
  return [...grupos].map(([nombre, dias]) => {
    const sesiones = [...dias].sort(([a], [b]) => a.localeCompare(b)).map(([fecha, filas]) => {
      const estimadas = filas.map(({ peso_kg, repeticiones }) => fuerzaEstimada(Number(peso_kg), repeticiones)).filter(Boolean);
      const mejor = [...filas].sort((a, b) => b.peso_kg - a.peso_kg || b.repeticiones - a.repeticiones || b.segundos - a.segundos)[0];
      return {
        fecha, mejor, series: filas.reduce((suma, { series }) => suma + series, 0),
        fuerza: estimadas.length ? Math.max(...estimadas) : null,
        peso: Number(mejor.peso_kg), repeticiones: Math.max(...filas.map(({ repeticiones }) => repeticiones)),
        segundos: Math.max(...filas.map(({ segundos }) => segundos ?? 0)),
      };
    });
    const medida = sesiones.every(({ segundos }) => segundos) ? "segundos" : sesiones.every(({ fuerza }) => fuerza) ? "fuerza" : sesiones.some(({ peso }) => peso > 0) ? "peso" : "repeticiones";
    const valores = sesiones.map((sesion) => sesion[medida]);
    // Se promedian dos sesiones en cada extremo para que un día aislado no decida la tendencia.
    let cambio = null;
    if (valores.length >= 4) {
      const antes = promedio(valores.slice(0, 2));
      if (antes > 0) cambio = Math.round((promedio(valores.slice(-2)) / antes - 1) * 1000) / 10;
    }
    return {
      nombre, sesiones, medida, valores, cambio, marca: Math.max(...valores),
      tendencia: cambio === null ? "" : cambio >= 2.5 ? "sube" : cambio <= -2.5 ? "baja" : "estable",
    };
  }).sort((a, b) => b.sesiones.length - a.sesiones.length || a.nombre.localeCompare(b.nombre, "es"));
}

// Carga de una sesión: esfuerzo del 1 al 10 por minutos (método sRPE).
function cargaSesion({ esfuerzo, duracion_min }) {
  return esfuerzo * duracion_min;
}

function agregarCargaSemanal(semanas, sesiones) {
  return semanas.map((semana) => {
    const fin = moverFecha(semana.inicio, 6);
    const propias = sesiones.filter(({ fecha }) => fecha >= semana.inicio && fecha <= fin);
    return {
      ...semana, cerradas: propias.length, carga: propias.reduce((suma, sesion) => suma + cargaSesion(sesion), 0),
      esfuerzo: propias.length ? promedio(propias.map(({ esfuerzo }) => esfuerzo)) : null,
    };
  });
}

function seriesPorZona(registros, zonasDeEjercicio) {
  const zonas = new Map(Object.keys(gruposZonas).map((zona) => [zona, 0]));
  let sinZona = 0;
  for (const { nombreBase, series } of registros) {
    const etiquetas = zonasDeEjercicio(nombreBase);
    const grupos = Object.entries(gruposZonas).filter(([, incluidas]) => incluidas.some((zona) => etiquetas.includes(zona)));
    if (!grupos.length) sinZona += series;
    for (const [zona] of grupos) zonas.set(zona, zonas.get(zona) + series);
  }
  return { zonas: [...zonas].filter(([, series]) => series > 0).sort((a, b) => b[1] - a[1]), sinZona };
}
