function duracionRutina(semanas) {
  return semanas ? `${semanas} ${Number(semanas) === 1 ? "semana" : "semanas"}` : "Sin definir";
}

function interpretarFechaRutina(inicio) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(inicio ?? "")) return null;
  const fecha = new Date(inicio + "T00:00:00Z");
  return Number.isNaN(fecha.getTime()) || fecha.toISOString().slice(0, 10) !== inicio ? null : fecha;
}

function mostrarFechaRutina(fecha) {
  return fecha && !Number.isNaN(fecha.getTime())
    ? new Intl.DateTimeFormat("es-CL", { dateStyle: "long", timeZone: "UTC" }).format(fecha)
    : "Sin definir";
}

function fechaInicioRutina(inicio) {
  return mostrarFechaRutina(interpretarFechaRutina(inicio));
}

function calcularFinRutina(inicio, semanas) {
  const fecha = interpretarFechaRutina(inicio);
  const cantidad = Number(semanas);
  if (!fecha || !Number.isSafeInteger(cantidad) || cantidad < 1) return null;
  fecha.setUTCDate(fecha.getUTCDate() + cantidad * 7 - 1);
  return Number.isNaN(fecha.getTime()) ? null : fecha;
}

function fechaFinRutina(inicio, semanas) {
  return mostrarFechaRutina(calcularFinRutina(inicio, semanas));
}

function estadoDiasRestantesRutina(dias) {
  const color = dias >= 14 ? "verde" : dias >= 2 ? "amarillo" : "rojo";
  const texto = dias < 0 ? "Rutina terminada" : dias === 0 ? "Termina hoy" : dias === 1 ? "Termina mañana" : `Quedan ${dias} días`;
  return { color, texto };
}

function luzFinRutina(estado) {
  const luz = document.createElement("span");
  luz.className = `luz-seguimiento luz-seguimiento-${estado.color}`;
  luz.title = estado.texto;
  luz.setAttribute("role", "img");
  luz.setAttribute("aria-label", estado.texto);
  return luz;
}

function fechaActualEnChile(fecha = new Date()) {
  const partes = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Santiago", year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(fecha);
  const { year, month, day } = Object.fromEntries(partes.map(({ type, value }) => [type, value]));
  return interpretarFechaRutina(`${year}-${month}-${day}`);
}
const diasDeportista = [
  ["lunes", "Lunes"], ["martes", "Martes"], ["miercoles", "Miércoles"], ["jueves", "Jueves"],
  ["viernes", "Viernes"], ["sabado", "Sábado"], ["domingo", "Domingo"],
];

function diaActualRutina(fecha = new Date()) {
  const nombre = new Intl.DateTimeFormat("es-CL", { weekday: "long", timeZone: "America/Santiago" }).format(fecha);
  return diasDeportista.find(([, dia]) => dia.toLowerCase() === nombre) ?? diasDeportista[0];
}

function diaConEntrenamiento(semana, dia) {
  return Array.isArray(semana?.[dia]) && semana[dia].length > 0;
}

// Une el día con su título: "Lunes: Día de piernas".
function nombreDiaConTitulo(dia, nombre, titulosDias) {
  const titulo = titulosDias?.[dia];
  return titulo ? `${nombre}: ${titulo}` : nombre;
}

// Las repeticiones se guardan como "12" si todas las series son iguales, o como "15-12-10" si cambian.
function repeticionesVarian(ejercicio) {
  return String(ejercicio.repeticiones ?? "").includes("-");
}

function repeticionesDeSerie(ejercicio, indice) {
  const lista = String(ejercicio.repeticiones ?? "").split("-");
  return lista[Math.min(indice, lista.length - 1)];
}

// Un ejercicio por tiempo guarda la duración de cada serie en vez de las repeticiones.
function segundosPorSerie(ejercicio) {
  return (Number(ejercicio.tiempoMinutos) || 0) * 60 + (Number(ejercicio.tiempoSegundos) || 0);
}

function textoSegundos(total) {
  const minutos = Math.floor(total / 60);
  return [minutos && `${minutos} min`, (total % 60 || !minutos) && `${total % 60} s`].filter(Boolean).join(" ");
}

const nivelesCargaRutina = ["Liviano", "Cómodo", "Cómodo pesado", "Pesado"];

function clavesEjerciciosRutina(dia, ejercicios) {
  const ocurrencias = new Map();
  return ejercicios.map((ejercicio) => {
    if (ejercicio.idSeguimiento) return ejercicio.idSeguimiento;
    const tipo = JSON.stringify([dia, ejercicio.nombre, ejercicio.equipo ?? ""]);
    const ocurrencia = (ocurrencias.get(tipo) ?? 0) + 1;
    ocurrencias.set(tipo, ocurrencia);
    return tipo + ":" + ocurrencia;
  });
}

