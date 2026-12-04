function actualizarResumenClientes(clientes) {
  const rutinas = clientes.flatMap(rutinasDeCliente);
  document.querySelector("#total-clientes-activos").textContent = clientes.length;
  document.querySelector("#total-rutinas").textContent = rutinas.filter(hayEjerciciosEnRutina).length;
  const hoy = fechaActualEnChile();
  const estado = estadoFinRutina(rutinas, hoy);
  const seguimiento = document.querySelector("#seguimiento-resumen");
  seguimiento.replaceChildren();
  if (estado) seguimiento.append(luzFinRutina(estado), estado.texto);
  else seguimiento.textContent = "—";
  actualizarRutinasProximas(clientes, hoy);
}

function actualizarRutinasProximas(clientes, hoy) {
  const proximas = [];
  for (const [indiceCliente, cliente] of clientes.entries()) {
    for (const [indiceRutina, rutina] of rutinasDeCliente(cliente).entries()) {
      if (!hayEjerciciosEnRutina(rutina)) continue;
      const fin = calcularFinRutina(rutina.inicio, rutina.semanas);
      if (!fin) continue;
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
