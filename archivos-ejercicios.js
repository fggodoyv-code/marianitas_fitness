function operarArchivoEjercicio(modo, operar) {
  return new Promise((resolver, rechazar) => {
    const apertura = indexedDB.open("marianitas_fitness.archivos", 1);
    apertura.onupgradeneeded = () => apertura.result.createObjectStore("ejercicios");
    apertura.onerror = () => rechazar(apertura.error);
    apertura.onsuccess = () => {
      const base = apertura.result;
      try {
        const transaccion = base.transaction("ejercicios", modo);
        const solicitud = operar(transaccion.objectStore("ejercicios"));
        transaccion.oncomplete = () => {
          base.close();
          resolver(solicitud.result);
        };
        transaccion.onabort = () => {
          base.close();
          rechazar(transaccion.error);
        };
      } catch (error) {
        base.close();
        rechazar(error);
      }
    };
  });
}

const vistaArchivoEjercicio = document.querySelector("#vista-archivo-ejercicio");
const contenidoArchivoEjercicio = document.querySelector("#contenido-archivo-ejercicio");
let urlArchivoEjercicio = "";
let turnoArchivo = 0;

vistaArchivoEjercicio?.addEventListener("close", () => {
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
