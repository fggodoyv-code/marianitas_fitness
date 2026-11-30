function actualizarResumenClientes(clientes) {
  document.querySelector("#total-clientes-activos").textContent = clientes.length;
  document.querySelector("#total-rutinas").textContent = clientes.filter(({ rutinaSemanal }) =>
    Object.values(rutinaSemanal ?? {}).some((ejercicios) => Array.isArray(ejercicios) && ejercicios.length > 0)
  ).length;
}

function actualizarResumenEjercicios(ejercicios) {
  document.querySelector("#total-ejercicios").textContent = ejercicios.length;
}
