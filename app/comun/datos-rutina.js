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

