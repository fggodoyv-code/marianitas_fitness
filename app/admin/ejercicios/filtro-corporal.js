const zonasIncluidas = {
  "Tren superior": ["Brazos", "Hombros", "Pecho", "Espalda", "Bíceps", "Tríceps", "Antebrazos", "Trapecio", "Dorsales", "Lumbares"],
  "Tren inferior": ["Piernas", "Glúteos", "Cuádriceps", "Isquiotibiales", "Pantorrillas"],
  Brazos: ["Bíceps", "Tríceps", "Antebrazos"],
  Espalda: ["Trapecio", "Dorsales", "Lumbares"],
  Piernas: ["Cuádriceps", "Isquiotibiales", "Pantorrillas"],
  Abdomen: ["Oblicuos"],
};

function ejercicioCoincideConZona(ejercicio, zona) {
  return !zona || ejercicio.zonas?.some((etiqueta) =>
    etiqueta === zona || zonasIncluidas[zona]?.includes(etiqueta)
  );
}

function conectarFiltroCorporal(mapa, alCambiar) {
  const botones = [...mapa.querySelectorAll("[data-zona]")];
  let seleccion = "";
  const seleccionar = (zona) => {
    seleccion = zona;
    for (const boton of botones) {
      boton.setAttribute("aria-pressed", String(boton.dataset.zona === seleccion));
    }
    alCambiar(seleccion);
  };
  for (const boton of botones) {
    boton.addEventListener("click", () => seleccionar(boton.dataset.zona === seleccion ? "" : boton.dataset.zona));
  }
  return seleccionar;
}

function normalizarNombreEjercicio(nombre) {
  return nombre.trim().normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase("es").replace(/\s+/g, " ");
}
