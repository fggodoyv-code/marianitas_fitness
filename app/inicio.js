const semanaMuestra = {
  Lunes: [["Peso muerto con mancuernas", "3 series de 10", "Cómodo pesado"], ["Patada de glúteo en polea", "3 series de 12", "Cómodo"], ["Plancha frontal", "3 series de 30 segundos", "Peso corporal"]],
  Miércoles: [["Remo en polea", "3 series de 10", "Cómodo"], ["Press de hombros en máquina", "3 series de 10", "Cómodo"], ["Bíceps con mancuernas", "2 series de 12", "Liviano"]],
  Viernes: [["Estocadas con mancuerna", "3 series de 8 por pierna", "Cómodo"], ["Máquina de cuádriceps", "3 series de 12", "Cómodo pesado"], ["Crunch inverso", "3 series de 12", "Peso corporal"]],
};
const diasMuestra = document.querySelectorAll('input[name="dia-muestra"]');
const listaMuestra = document.querySelector("#ejercicios-muestra");
const tituloMuestra = document.querySelector("#titulo-dia-muestra");

function mostrarDiaMuestra(dia) {
  tituloMuestra.textContent = dia;
  const ejercicios = semanaMuestra[dia];
  listaMuestra.replaceChildren(...(ejercicios ?? [["Día de descanso", "Recupera energía para tu próximo entrenamiento.", ""]]).map(([nombre, detalle, carga]) => {
    const fila = document.createElement("li");
    const titulo = document.createElement("strong");
    titulo.textContent = nombre;
    const texto = document.createElement("span");
    texto.textContent = detalle;
    fila.append(titulo, texto);
    if (carga) {
      const nivel = document.createElement("span");
      nivel.className = "carga-muestra";
      nivel.textContent = carga;
      fila.append(nivel);
    }
    return fila;
  }));
}

for (const opcion of diasMuestra) opcion.addEventListener("change", () => mostrarDiaMuestra(opcion.value));
mostrarDiaMuestra([...diasMuestra].find((opcion) => opcion.checked).value);

if (haySesionClienteGuardada()) {
  const cuenta = document.querySelector("#enlace-cuenta");
  cuenta.href = "mis-rutinas.html";
  cuenta.textContent = "Mi cuenta";
}
