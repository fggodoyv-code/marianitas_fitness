function actualizarResumenClientes(clientes) {
  document.querySelector("#total-clientes-activos").textContent = clientes.length;
  document.querySelector("#total-rutinas").textContent = clientes.flatMap(rutinasDeCliente).filter(hayEjerciciosEnRutina).length;
}

function actualizarResumenEjercicios(ejercicios) {
  document.querySelector("#total-ejercicios").textContent = ejercicios.length;
}
