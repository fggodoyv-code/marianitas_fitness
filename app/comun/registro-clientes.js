const claveClientes = "marianitas_fitness.clientes";

function rutinasDeCliente(cliente) {
  if (Array.isArray(cliente.rutinas)) return cliente.rutinas;
  const { rutinaSemanal, idRutina, numeroRutina, enlaceRutina } = cliente;
  return rutinaSemanal ? [{ titulo: "Rutina 1", rutinaSemanal, idRutina, numeroRutina, enlaceRutina }] : [];
}

function hayEjerciciosEnRutina(rutina) {
  return Object.values(rutina.rutinaSemanal ?? {}).some((dia) => Array.isArray(dia) && dia.length > 0);
}

function fechaActual() {
  const hoy = new Date();
  return [hoy.getFullYear(), hoy.getMonth() + 1, hoy.getDate()]
    .map((parte) => String(parte).padStart(2, "0")).join("-");
}

function leerClientes() {
  const registros = JSON.parse(localStorage.getItem(claveClientes) ?? "[]");
  if (!Array.isArray(registros)) throw new Error("Formato de fichas inválido");
  return registros;
}

function escribirClientes(registros) {
  localStorage.setItem(claveClientes, JSON.stringify(registros));
  avisarDatosGuardados();
}

function avisarDatosGuardados() {
  window.dispatchEvent(new Event("marianitas:datos-guardados"));
}
