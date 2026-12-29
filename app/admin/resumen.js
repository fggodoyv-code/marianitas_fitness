function actualizarResumenClientes(clientes) {
  const hoy = fechaActualEnChile();
  const sinRutina = clientes.filter((cliente) => necesitaRutina(cliente, hoy)).length;
  document.querySelector("#total-clientes-activos").textContent = clientes.length;
  document.querySelector("#total-con-rutina").textContent = clientes.filter((cliente) =>
    rutinaPrincipal(rutinasDeCliente(cliente), hoy)?.situacion.clave === "vigente").length;
  document.querySelector("#total-sin-rutina").textContent = sinRutina;
  document.querySelector("#ver-sin-rutina").hidden = sinRutina === 0;
  actualizarRutinasProximas(clientes, hoy);
}

document.querySelector("#ver-sin-rutina").addEventListener("click", () => {
  navegarVista("#clientes");
  filtrarClientes("sin-rutina");
});

function actualizarRutinasProximas(clientes, hoy) {
  const proximas = [];
  for (const [indiceCliente, cliente] of clientes.entries()) {
    for (const [indiceRutina, rutina] of rutinasDeCliente(cliente).entries()) {
      if (!hayEjerciciosEnRutina(rutina)) continue;
      const fin = calcularFinRutina(rutina.inicio, rutina.semanas);
      if (!fin) continue;
      // Si ya hay otra rutina preparada para después, no hace falta avisar.
      if (rutinasDeCliente(cliente).some((otra) => hayEjerciciosEnRutina(otra) && interpretarFechaRutina(otra.inicio) > fin)) continue;
      const dias = (fin - hoy) / 86_400_000;
      if (dias >= 0 && dias < 14) proximas.push({ cliente, rutina, fin, dias, indiceCliente, indiceRutina });
    }
  }
  proximas.sort((primera, segunda) => primera.dias - segunda.dias);
  const filas = proximas.map(({ cliente, rutina, fin, dias, indiceCliente, indiceRutina }) => {
    const fila = document.createElement("tr");
    const nombre = nombreCompleto(cliente);
    const titulo = rutina.titulo || "Rutina semanal";
    for (const valor of [nombre, titulo, mostrarFechaRutina(fin)]) {
      fila.insertCell().textContent = valor;
    }
    const estado = estadoDiasRestantesRutina(dias);
    const indicador = document.createElement("span");
    indicador.className = "titulo-seguimiento-rutina";
    indicador.append(luzFinRutina(estado), estado.texto);
    fila.insertCell().append(indicador);
    const editar = botonCliente("Ir a editar", `Editar ${titulo} de ${nombre}`, () => {
      navegarVista("#clientes");
      abrirGestionRutinas(cliente, indiceCliente);
      editarPlanRutina(indiceRutina);
    });
    fila.insertCell().append(editar);
    return fila;
  });
  document.querySelector("#filas-rutinas-proximas").replaceChildren(...filas);
  document.querySelector("#total-rutinas-proximas").textContent = `(${filas.length})`;
  document.querySelector("#tabla-rutinas-proximas").hidden = filas.length === 0;
  document.querySelector("#rutinas-proximas-vacias").hidden = filas.length > 0;
}

function actualizarResumenEjercicios(ejercicios) {
  document.querySelector("#total-ejercicios").textContent = ejercicios.length;
}
