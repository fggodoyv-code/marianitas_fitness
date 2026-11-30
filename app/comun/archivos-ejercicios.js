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
