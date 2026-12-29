const milisegundosDia = 86_400_000;

// Describe en qué punto está una rutina según sus fechas.
function situacionRutina(rutina, hoy) {
  if (!hayEjerciciosEnRutina(rutina)) return { clave: "borrador", texto: "Borrador sin ejercicios", color: "gris", avance: 0 };
  const inicio = interpretarFechaRutina(rutina.inicio);
  const fin = calcularFinRutina(rutina.inicio, rutina.semanas);
  if (!fin) return { clave: "sin-fecha", texto: "Falta la fecha de inicio", color: "gris", avance: 0 };
  if (hoy < inicio) {
    const dias = (inicio - hoy) / milisegundosDia;
    return { clave: "proxima", texto: dias === 1 ? "Empieza mañana" : `Empieza en ${dias} días`, color: "gris", avance: 0, fin };
  }
  const restantes = (fin - hoy) / milisegundosDia;
  const semana = Math.min(Number(rutina.semanas), Math.floor((hoy - inicio) / milisegundosDia / 7) + 1);
  const { color, texto } = estadoDiasRestantesRutina(restantes);
  if (restantes < 0) return { clave: "terminada", texto, color, avance: 1, fin, restantes };
  return {
    clave: "vigente", texto, color, fin, restantes, semana,
    avance: ((hoy - inicio) / milisegundosDia + 1) / (Number(rutina.semanas) * 7),
  };
}

// Primero la rutina vigente, luego la próxima. Una terminada solo importa si no hay otra.
function rutinaPrincipal(rutinas, hoy) {
  const prioridad = { vigente: 0, proxima: 1, "sin-fecha": 2, borrador: 3, terminada: 4 };
  return rutinas.map((rutina) => ({ rutina, situacion: situacionRutina(rutina, hoy) }))
    .sort((a, b) => prioridad[a.situacion.clave] - prioridad[b.situacion.clave] ||
      (b.rutina.inicio ?? "").localeCompare(a.rutina.inicio ?? ""))[0] ?? null;
}

function necesitaRutina(cliente, hoy) {
  return !["vigente", "proxima"].includes(rutinaPrincipal(rutinasDeCliente(cliente), hoy)?.situacion.clave);
}

function barraAvanceRutina(situacion) {
  const barra = document.createElement("div");
  barra.className = "avance-rutina";
  barra.setAttribute("aria-hidden", "true");
  const relleno = document.createElement("span");
  relleno.style.width = `${Math.round(situacion.avance * 100)}%`;
  barra.append(relleno);
  return barra;
}

function etiquetaSituacion(situacion) {
  const etiqueta = document.createElement("span");
  etiqueta.className = "situacion-rutina";
  const luz = luzFinRutina(situacion);
  luz.setAttribute("aria-hidden", "true");
  etiqueta.append(luz, situacion.texto);
  return etiqueta;
}
