function estadoFinRutina(rutinas, hoy) {
  let dias = Infinity;
  for (const rutina of rutinas) {
    if (!hayEjerciciosEnRutina(rutina)) continue;
    const fin = calcularFinRutina(rutina.inicio, rutina.semanas);
    if (fin) dias = Math.min(dias, (fin - hoy) / 86_400_000);
  }
  if (dias === Infinity) return null;
  return estadoDiasRestantesRutina(dias);
}
