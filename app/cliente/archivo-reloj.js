// Lee el pulso de un archivo .fit o del .zip que entrega Garmin Connect. Todo ocurre en el navegador.
const epocaFit = 631_065_600;
const mensajeSesionFit = 18;
const mensajeRegistroFit = 20;

async function extraerFitDeZip(bytes) {
  const vista = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let final = bytes.length - 22;
  while (final >= 0 && vista.getUint32(final, true) !== 0x06054b50) final -= 1;
  if (final < 0) throw new Error("El archivo .zip está dañado.");
  let posicion = vista.getUint32(final + 16, true);
  for (let restantes = vista.getUint16(final + 10, true); restantes > 0; restantes -= 1) {
    if (vista.getUint32(posicion, true) !== 0x02014b50) break;
    const metodo = vista.getUint16(posicion + 10, true);
    const comprimido = vista.getUint32(posicion + 20, true);
    const largoNombre = vista.getUint16(posicion + 28, true);
    const nombre = new TextDecoder().decode(bytes.subarray(posicion + 46, posicion + 46 + largoNombre));
    if (/\.fit$/i.test(nombre)) {
      const local = vista.getUint32(posicion + 42, true);
      const inicio = local + 30 + vista.getUint16(local + 26, true) + vista.getUint16(local + 28, true);
      const datos = bytes.subarray(inicio, inicio + comprimido);
      if (metodo === 0) return datos;
      if (metodo !== 8) break;
      const flujo = new Blob([datos]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
      return new Uint8Array(await new Response(flujo).arrayBuffer());
    }
    posicion += 46 + largoNombre + vista.getUint16(posicion + 30, true) + vista.getUint16(posicion + 32, true);
  }
  throw new Error("El .zip no contiene una actividad .fit. En Garmin Connect elige «Exportar archivo».");
}

function leerCampoFit(vista, posicion, tamano, littleEndian) {
  if (tamano === 1) return vista.getUint8(posicion);
  if (tamano === 2) return vista.getUint16(posicion, littleEndian);
  if (tamano === 4) return vista.getUint32(posicion, littleEndian);
  return null;
}

// Interpreta solo los mensajes necesarios y salta el resto según el tamaño que declara el archivo.
function interpretarFit(bytes) {
  const vista = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const muestras = [];
  const sesiones = [];
  let base = 0;
  while (base + 12 <= bytes.length) {
    const cabecera = vista.getUint8(base);
    if (cabecera < 12 || String.fromCharCode(...bytes.subarray(base + 8, base + 12)) !== ".FIT") {
      if (base === 0) throw new Error("Este archivo no es una actividad .fit.");
      break;
    }
    const definiciones = new Map();
    let posicion = base + cabecera;
    const fin = posicion + vista.getUint32(base + 4, true);
    if (fin > bytes.length) throw new Error("El archivo está incompleto. Descárgalo otra vez.");
    let ultimaHora = 0;
    while (posicion < fin) {
      const marca = vista.getUint8(posicion);
      posicion += 1;
      if (!(marca & 0x80) && marca & 0x40) {
        const littleEndian = vista.getUint8(posicion + 1) === 0;
        const mensaje = vista.getUint16(posicion + 2, littleEndian);
        const cantidad = vista.getUint8(posicion + 4);
        posicion += 5;
        const campos = [];
        for (let indice = 0; indice < cantidad; indice += 1, posicion += 3) {
          campos.push({ numero: vista.getUint8(posicion), tamano: vista.getUint8(posicion + 1) });
        }
        if (marca & 0x20) {
          const extras = vista.getUint8(posicion);
          posicion += 1;
          for (let indice = 0; indice < extras; indice += 1, posicion += 3) campos.push({ numero: -1, tamano: vista.getUint8(posicion + 1) });
        }
        definiciones.set(marca & 0x0f, { littleEndian, mensaje, campos });
        continue;
      }
      const comprimida = Boolean(marca & 0x80);
      const definicion = definiciones.get(comprimida ? marca >> 5 & 0x03 : marca & 0x0f);
      if (!definicion) throw new Error("No se pudo interpretar el archivo del reloj.");
      const valores = {};
      const interesa = definicion.mensaje === mensajeRegistroFit || definicion.mensaje === mensajeSesionFit;
      for (const { numero, tamano } of definicion.campos) {
        if (numero === 253 || interesa) valores[numero] = leerCampoFit(vista, posicion, tamano, definicion.littleEndian);
        posicion += tamano;
      }
      if (comprimida) {
        const desfase = marca & 0x1f;
        ultimaHora = (ultimaHora & ~0x1f) + desfase + (desfase < (ultimaHora & 0x1f) ? 0x20 : 0);
      } else if (valores[253]) ultimaHora = valores[253];
      if (definicion.mensaje === mensajeRegistroFit && valores[3] >= 30 && valores[3] <= 240 && ultimaHora) {
        muestras.push([ultimaHora + epocaFit, valores[3]]);
      }
      if (definicion.mensaje === mensajeSesionFit && valores[2]) sesiones.push(valores[2] + epocaFit);
    }
    base = fin + 2;
  }
  return { muestras: muestras.sort((a, b) => a[0] - b[0]), inicio: Math.min(...sesiones, muestras[0]?.[0] ?? Infinity) };
}

async function leerActividadReloj(archivo) {
  if (archivo.size > 20_000_000) throw new Error("El archivo es demasiado grande para ser una actividad.");
  let bytes = new Uint8Array(await archivo.arrayBuffer());
  if (bytes[0] === 0x50 && bytes[1] === 0x4b) bytes = await extraerFitDeZip(bytes);
  let actividad;
  try {
    actividad = interpretarFit(bytes);
  } catch (error) {
    if (error instanceof RangeError) throw new Error("El archivo está incompleto. Descárgalo otra vez.");
    throw error;
  }
  const { muestras, inicio } = actividad;
  if (muestras.length < 10 || muestras.at(-1)[0] - inicio < 60) throw new Error("Esta actividad no tiene pulso suficiente.");
  return { inicio, ...resumirMuestrasPulso(muestras, inicio) };
}
