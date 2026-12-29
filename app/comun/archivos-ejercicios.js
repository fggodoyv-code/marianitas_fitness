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

function rutaArchivoCatalogo(id) {
  return `catalogo/${id}`;
}

// Busca primero en este navegador y luego en el respaldo privado de la administración.
async function leerArchivoEjercicio(id) {
  const local = await operarArchivoEjercicio("readonly", (almacen) => almacen.get(id));
  if (local) return local;
  const servicio = await obtenerSupabaseRutinas("administrador");
  const { data, error } = await servicio.storage.from(carpetaRutinasPrivadas).download(rutaArchivoCatalogo(id));
  if (error || !data) return undefined;
  await operarArchivoEjercicio("readwrite", (almacen) => almacen.put(data, id)).catch(() => {});
  return data;
}
