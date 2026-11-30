const claveClientes = "marianitas_fitness.clientes";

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
}
