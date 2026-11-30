const vistaArchivoEjercicio = document.querySelector("#vista-archivo-ejercicio");
const contenidoArchivoEjercicio = document.querySelector("#contenido-archivo-ejercicio");
let urlArchivoEjercicio = "";
let turnoArchivo = 0;

vistaArchivoEjercicio.addEventListener("close", () => {
  contenidoArchivoEjercicio.replaceChildren();
  if (urlArchivoEjercicio) URL.revokeObjectURL(urlArchivoEjercicio);
  urlArchivoEjercicio = "";
});

async function mostrarArchivoEjercicio(ejercicio) {
  const turno = ++turnoArchivo;
  document.querySelector("#titulo-archivo-ejercicio").textContent = ejercicio.nombre;
  contenidoArchivoEjercicio.textContent = "Cargando archivo…";
  vistaArchivoEjercicio.showModal();
  try {
    const archivo = await operarArchivoEjercicio("readonly", (almacen) => almacen.get(ejercicio.archivo.id));
    if (!vistaArchivoEjercicio.open || turno !== turnoArchivo) return;
    if (!archivo) throw new Error("Archivo no encontrado");
    const esVideo = archivo.type.startsWith("video/");
    const medio = document.createElement(esVideo ? "video" : "img");
    if (esVideo) {
      medio.controls = true;
      medio.playsInline = true;
    } else {
      medio.alt = `Foto explicativa de ${ejercicio.nombre}`;
    }
    medio.addEventListener("error", () => {
      contenidoArchivoEjercicio.textContent = "Este navegador no puede mostrar el archivo.";
    });
    urlArchivoEjercicio = URL.createObjectURL(archivo);
    medio.src = urlArchivoEjercicio;
    contenidoArchivoEjercicio.replaceChildren(medio);
  } catch {
    if (vistaArchivoEjercicio.open && turno === turnoArchivo) {
      contenidoArchivoEjercicio.textContent = "No se pudo abrir el archivo en este navegador.";
    }
  }
}
