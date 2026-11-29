const vistas = [...document.querySelectorAll("[data-vista]")];
const enlaces = document.querySelectorAll(".lateral nav a");

function mostrarVista() {
  const destino = vistas.find((vista) => "#" + vista.id === location.hash) ?? vistas[0];
  for (const vista of vistas) vista.hidden = vista !== destino;
  for (const enlace of enlaces) {
    if (enlace.hash === "#" + destino.id) {
      enlace.setAttribute("aria-current", "page");
    } else {
      enlace.removeAttribute("aria-current");
    }
  }
}

window.addEventListener("hashchange", mostrarVista);
mostrarVista();

const claveEjercicios = "marianitas_fitness.ejercicios";
const claveCatalogoEquipamiento = "marianitas_fitness.catalogo-equipamiento-v1";
const claveCatalogoAbdominales = "marianitas_fitness.catalogo-abdominales-v1";
const formularioEjercicio = document.querySelector("#formulario-ejercicio");
const listaEjercicios = document.querySelector("#lista-ejercicios");
const tablaEjercicios = document.querySelector("#tabla-ejercicios");
const ejerciciosVacio = document.querySelector("#ejercicios-vacio");
const estadoEjercicios = document.querySelector("#estado-ejercicios");
const errorEjercicio = document.querySelector("#error-ejercicio");
const dialogoEjercicio = document.querySelector("#dialogo-ejercicio");
const nuevoEjercicio = document.querySelector("#nuevo-ejercicio");
const cancelarEjercicio = document.querySelector("#cancelar-ejercicio");
const guardarEjercicio = formularioEjercicio.querySelector('[type="submit"]');
const resultadoZona = document.querySelector("#resultado-zona");
const buscarEjercicioCatalogo = document.querySelector("#buscar-ejercicio-catalogo");
const resultadoBusquedaCatalogo = document.querySelector("#resultado-busqueda-catalogo");
let zonaSeleccionada = "";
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
let ejerciciosGuardados = [];
let alGuardarEjercicio;
let ejercicioEnEdicion;

function leerEjercicios() {
  const registros = JSON.parse(localStorage.getItem(claveEjercicios) ?? "[]");
  if (!Array.isArray(registros)) throw new Error("Formato de ejercicios inválido");
  return registros;
}

function enlaceMaterial(valor) {
  try {
    const url = new URL(valor);
    if (["https:", "http:"].includes(url.protocol)) return url.href;
  } catch {
    return "";
  }
  return "";
}

function mostrarEjercicios() {
  document.querySelector("#total-ejercicios").textContent = ejerciciosGuardados.length;
  listaEjercicios.replaceChildren();
  ejerciciosVacio.hidden = ejerciciosGuardados.length > 0;
  const busqueda = normalizarNombreEjercicio(buscarEjercicioCatalogo.value);
  const visibles = [...ejerciciosGuardados.entries()].filter(([, ejercicio]) =>
    ejercicioCoincideConZona(ejercicio, zonaSeleccionada) &&
    normalizarNombreEjercicio(`${ejercicio.nombre} ${ejercicio.equipo ?? ""}`).includes(busqueda)
  );
  tablaEjercicios.hidden = visibles.length === 0;
  const total = `${visibles.length} ${visibles.length === 1 ? "ejercicio" : "ejercicios"}`;
  resultadoZona.textContent = zonaSeleccionada && !busqueda ? `${zonaSeleccionada}: ${total}` : "";
  resultadoBusquedaCatalogo.textContent = busqueda ? (visibles.length ? total : "No hay ejercicios que coincidan con la búsqueda.") : "";
  for (const [indice, ejercicio] of visibles) {
    const fila = listaEjercicios.insertRow();
    fila.dataset.indiceEjercicio = indice;
    fila.insertCell().textContent = ejercicio.nombre;
    fila.insertCell().textContent = ejercicio.equipo || "—";
    fila.insertCell().textContent = ejercicio.zonas?.join(", ") || "—";
    fila.insertCell().textContent = ejercicio.notas || "—";
    const material = fila.insertCell();
    const url = enlaceMaterial(ejercicio.material);
    if (ejercicio.archivo) {
      const verArchivo = document.createElement("button");
      verArchivo.type = "button";
      verArchivo.className = "sesion";
      verArchivo.textContent = ejercicio.archivo.tipo.startsWith("video/") ? "Ver video" : "Ver foto";
      verArchivo.title = ejercicio.archivo.nombre;
      verArchivo.addEventListener("click", () => mostrarArchivoEjercicio(ejercicio));
      material.append(verArchivo);
    }
    if (url) {
      const enlace = document.createElement("a");
      enlace.href = url;
      enlace.target = "_blank";
      enlace.rel = "noopener noreferrer";
      enlace.textContent = "Ver foto o video";
      enlace.setAttribute("aria-label", `Ver foto o video de ${ejercicio.nombre} en una pestaña nueva`);
      material.append(enlace);
    } else if (!ejercicio.archivo) {
      material.textContent = "—";
    }
    const acciones = document.createElement("div");
    acciones.className = "acciones-ficha";
    for (const [icono, titulo, clase, accion] of [
      ["✎", "Editar ejercicio", "icono-ficha", () => abrirNuevoEjercicio(undefined, { indice, ejercicio })],
      ["🗑︎", "Borrar ejercicio", "icono-ficha icono-borrar", () => borrarEjercicio(indice, ejercicio)],
    ]) {
      const boton = document.createElement("button");
      boton.type = "button";
      boton.className = clase;
      boton.title = titulo;
      boton.textContent = icono;
      boton.setAttribute("aria-label", `${titulo}: ${ejercicio.nombre}`);
      boton.addEventListener("click", accion);
      acciones.append(boton);
    }
    fila.insertCell().append(acciones);
  }
}

conectarFiltroCorporal(resultadoZona.closest(".filtro-corporal"), (zona) => {
  zonaSeleccionada = zona;
  mostrarEjercicios();
});
buscarEjercicioCatalogo.addEventListener("input", mostrarEjercicios);

function normalizarNombreEjercicio(nombre) {
  return nombre.trim().normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase("es").replace(/\s+/g, " ");
}

function incorporarCatalogo(clave, ejercicios) {
  if (localStorage.getItem(clave)) return;
  const registros = leerEjercicios();
  for (const base of ejercicios) {
    const nombre = normalizarNombreEjercicio(base.nombre);
    const existente = registros.find((ejercicio) =>
      normalizarNombreEjercicio(ejercicio.nombre) === nombre && (!ejercicio.equipo || ejercicio.equipo === base.equipo)
    );
    if (!existente) {
      registros.push(base);
    } else if (!existente.equipo) {
      existente.equipo = base.equipo;
    }
  }
  localStorage.setItem(claveEjercicios, JSON.stringify(registros));
  localStorage.setItem(clave, "1");
}

function borrarEjercicio(indice, ejercicio) {
  if (!window.confirm(`¿Borrar «${ejercicio.nombre}» del catálogo?`)) return;
  try {
    const registros = leerEjercicios();
    if (JSON.stringify(registros[indice]) !== JSON.stringify(ejercicio)) {
      cargarEjercicios();
      estadoEjercicios.textContent = "El catálogo cambió. Revisa la fila antes de volver a intentar.";
      return;
    }
    registros.splice(indice, 1);
    localStorage.setItem(claveEjercicios, JSON.stringify(registros));
    ejerciciosGuardados = registros;
  } catch {
    estadoEjercicios.textContent = "No se pudo borrar el ejercicio.";
    return;
  }
  mostrarEjercicios();
  estadoEjercicios.textContent = "Ejercicio borrado del catálogo.";
  nuevoEjercicio.focus();
}

function abrirNuevoEjercicio(alGuardar, edicion) {
  alGuardarEjercicio = alGuardar;
  ejercicioEnEdicion = edicion;
  formularioEjercicio.reset();
  const ejercicio = edicion?.ejercicio;
  document.querySelector("#titulo-ejercicio").textContent = ejercicio ? "Editar ejercicio" : "Crear ejercicio";
  for (const campo of ["nombre", "equipo", "notas", "material"]) {
    formularioEjercicio.elements[campo].value = ejercicio?.[campo] ?? "";
  }
  for (const zona of formularioEjercicio.querySelectorAll('[name="zonas"]')) {
    zona.checked = ejercicio?.zonas?.includes(zona.value) ?? false;
  }
  const actual = document.querySelector("#archivo-actual-ejercicio");
  actual.hidden = !ejercicio?.archivo;
  actual.textContent = ejercicio?.archivo ? `Archivo actual: ${ejercicio.archivo.nombre}. Elige otro archivo para reemplazarlo.` : "";
  formularioEjercicio.elements.notas.required = !ejercicio || Boolean(ejercicio.notas);
  errorEjercicio.textContent = "";
  dialogoEjercicio.showModal();
}

nuevoEjercicio.addEventListener("click", () => abrirNuevoEjercicio());
cancelarEjercicio.addEventListener("click", () => dialogoEjercicio.close());
dialogoEjercicio.addEventListener("cancel", (evento) => {
  if (guardarEjercicio.disabled) evento.preventDefault();
});

formularioEjercicio.addEventListener("submit", async (evento) => {
  evento.preventDefault();
  if (guardarEjercicio.disabled) return;
  const datos = new FormData(formularioEjercicio);
  const zonas = datos.getAll("zonas");
  const nombre = datos.get("nombre").trim();
  const equipo = datos.get("equipo");
  const notas = datos.get("notas").trim();
  const valorMaterial = datos.get("material").trim();
  const material = enlaceMaterial(valorMaterial);
  const archivo = formularioEjercicio.elements.archivo.files[0];
  if (!zonas.length && (!ejercicioEnEdicion || ejercicioEnEdicion.ejercicio.zonas?.length)) {
    errorEjercicio.textContent = "Marca al menos una zona que quieras trabajar.";
    formularioEjercicio.querySelector('[name="zonas"]').focus();
    return;
  }
  if (!nombre || (!notas && formularioEjercicio.elements.notas.required)) {
    errorEjercicio.textContent = "Completa el nombre y las indicaciones.";
    formularioEjercicio.elements[nombre ? "notas" : "nombre"].focus();
    return;
  }
  if (valorMaterial && !material) {
    errorEjercicio.textContent = "Ingresa un enlace a la foto o video que empiece con https:// o http://.";
    formularioEjercicio.elements.material.focus();
    return;
  }
  if (archivo && (!/^(image|video)\//.test(archivo.type) || !archivo.size)) {
    errorEjercicio.textContent = "Selecciona un archivo de imagen o video válido.";
    formularioEjercicio.elements.archivo.focus();
    return;
  }
  guardarEjercicio.disabled = cancelarEjercicio.disabled = true;
  errorEjercicio.textContent = archivo ? "Guardando archivo…" : "";
  const ejercicio = { ...ejercicioEnEdicion?.ejercicio, nombre, equipo, notas, zonas, material };
  let archivoGuardado;
  try {
    if (archivo) {
      const id = crypto.randomUUID();
      await operarArchivoEjercicio("readwrite", (almacen) => almacen.add(archivo, id));
      archivoGuardado = id;
      ejercicio.archivo = { id, nombre: archivo.name, tipo: archivo.type };
    }
    const nuevos = leerEjercicios();
    if (ejercicioEnEdicion) {
      const { indice, ejercicio: anterior } = ejercicioEnEdicion;
      if (JSON.stringify(nuevos[indice]) !== JSON.stringify(anterior)) {
        if (archivoGuardado) await operarArchivoEjercicio("readwrite", (almacen) => almacen.delete(archivoGuardado));
        errorEjercicio.textContent = "El ejercicio cambió en otra pestaña. Cierra y vuelve a abrir su ficha.";
        return;
      }
      nuevos[indice] = ejercicio;
    } else {
      nuevos.push(ejercicio);
    }
    localStorage.setItem(claveEjercicios, JSON.stringify(nuevos));
    ejerciciosGuardados = nuevos;
  } catch {
    if (archivoGuardado) {
      await operarArchivoEjercicio("readwrite", (almacen) => almacen.delete(archivoGuardado)).catch(() => {});
    }
    errorEjercicio.textContent = archivo
      ? "No se pudo guardar el archivo. Comprueba el espacio disponible o intenta con uno más pequeño."
      : "No se pudo guardar el ejercicio en este navegador.";
    return;
  } finally {
    guardarEjercicio.disabled = cancelarEjercicio.disabled = false;
  }
  mostrarEjercicios();
  estadoEjercicios.textContent = ejercicioEnEdicion ? "Ejercicio actualizado." : "Ejercicio guardado.";
  dialogoEjercicio.close();
  if (alGuardarEjercicio) {
    alGuardarEjercicio(ejerciciosGuardados.length - 1);
  } else if (ejercicioEnEdicion) {
    const botonEditar = Array.from(listaEjercicios.rows)
      .find((fila) => Number(fila.dataset.indiceEjercicio) === ejercicioEnEdicion.indice)
      ?.querySelector(".acciones-ficha button");
    (botonEditar ?? nuevoEjercicio).focus();
  } else {
    nuevoEjercicio.focus();
  }
});

function cargarEjercicios() {
  try {
    ejerciciosGuardados = leerEjercicios();
    mostrarEjercicios();
    estadoEjercicios.textContent = "";
  } catch {
    estadoEjercicios.textContent = "No se pudieron cargar los ejercicios.";
  }
}

window.addEventListener("storage", (evento) => {
  if (evento.key === claveEjercicios) cargarEjercicios();
});
cargarEjercicios();
try {
  incorporarCatalogo(claveCatalogoEquipamiento, ejerciciosBase);
  incorporarCatalogo(claveCatalogoAbdominales, ejerciciosAbdominales);
  cargarEjercicios();
} catch {
  estadoEjercicios.textContent = "No se pudieron incorporar los ejercicios nuevos.";
}
