const claveEstadoRespaldo = "marianitas_fitness.respaldo";
const claveArchivosRespaldados = "marianitas_fitness.respaldo-archivos";
const datosRespaldo = {
  clientes: { local: claveClientes, nombre: "las fichas y rutinas", recargar: () => cargarClientes() },
  ejercicios: { local: claveEjercicios, nombre: "el catálogo de ejercicios", recargar: () => cargarEjercicios() },
  mensajes: { local: claveMensajesRutina, nombre: "los mensajes tipo", recargar: () => {} },
};
const estadoRespaldo = document.querySelector("#estado-respaldo");
const botonRespaldo = document.querySelector("#respaldar-ahora");
let temporizadorRespaldo;
let respaldoEnPausa = false;
let subiendoArchivosRespaldo = false;

function leerEstadoRespaldo() {
  try {
    return JSON.parse(localStorage.getItem(claveEstadoRespaldo) ?? "{}");
  } catch {
    return {};
  }
}

function anotarVersionRespaldo(clave, version, huella) {
  localStorage.setItem(claveEstadoRespaldo, JSON.stringify({ ...leerEstadoRespaldo(), [clave]: { version, huella } }));
}

async function huellaRespaldo(texto) {
  const resumen = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(texto));
  return Array.from(new Uint8Array(resumen), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

// Un navegador nuevo parte sin fichas y con el catálogo inicial. Eso nunca debe reemplazar una copia real.
function datosSinUsoRespaldo(clave, texto) {
  if (texto === null) return true;
  if (clave === "clientes") return texto === "[]";
  return clave === "ejercicios" && (texto === "[]" || texto === JSON.stringify([...ejerciciosBase, ...ejerciciosAbdominales]));
}

function detalleCopiaRespaldo(texto) {
  const datos = JSON.parse(texto);
  return Array.isArray(datos) ? ` (${datos.length} ${datos.length === 1 ? "registro" : "registros"})` : "";
}

function elegirCopiaRespaldo(nombre, local, remoto) {
  const enLinea = `la copia en línea${detalleCopiaRespaldo(remoto)}`;
  const enEquipo = `la de este equipo${detalleCopiaRespaldo(local)}`;
  if (window.confirm(`Hay dos versiones de ${nombre}: ${enLinea} y ${enEquipo}.\n\n¿Usar ${enLinea} en este equipo?`)) return "remoto";
  if (window.confirm(`¿Reemplazar ${enLinea} por ${enEquipo}?\n\nSi cancelas, no se cambia ninguna y el respaldo queda en pausa.`)) return "local";
  return "";
}

async function subirCopiaRespaldo(servicio, clave, texto, huella, versionRemota) {
  const version = (versionRemota ?? 0) + 1;
  const fila = { contenido: texto, version, actualizado: new Date().toISOString() };
  const tabla = servicio.from("respaldo_panel");
  const { data, error } = await (versionRemota === undefined
    ? tabla.insert({ clave, ...fila }).select("version")
    : tabla.update(fila).eq("clave", clave).eq("version", versionRemota).select("version"));
  if (error) throw error;
  if (!data.length) throw new Error("La copia en línea cambió durante el respaldo.");
  anotarVersionRespaldo(clave, version, huella);
}

async function sincronizarDatoRespaldo(servicio, clave, versionRemota, preguntar) {
  const { local, nombre, recargar } = datosRespaldo[clave];
  const texto = localStorage.getItem(local);
  if (texto !== null) JSON.parse(texto);
  const base = leerEstadoRespaldo()[clave];
  const huella = texto === null ? "" : await huellaRespaldo(texto);
  const sinUso = texto === null || (!base && datosSinUsoRespaldo(clave, texto));
  const cambioLocal = !sinUso && huella !== base?.huella;

  if (versionRemota === undefined) {
    if (!sinUso) await subirCopiaRespaldo(servicio, clave, texto, huella);
    return true;
  }
  if (!sinUso && base?.version === versionRemota) {
    if (cambioLocal) await subirCopiaRespaldo(servicio, clave, texto, huella, versionRemota);
    return true;
  }

  const { data, error } = await servicio.from("respaldo_panel").select("contenido,version").eq("clave", clave).single();
  if (error) throw error;
  const huellaRemota = await huellaRespaldo(data.contenido);
  if (huellaRemota === huella) {
    anotarVersionRespaldo(clave, data.version, huella);
    return true;
  }
  if (cambioLocal) {
    const eleccion = preguntar ? elegirCopiaRespaldo(nombre, texto, data.contenido) : "";
    if (!eleccion) return false;
    // La versión descartada queda guardada en este navegador.
    localStorage.setItem(`marianitas_fitness.copia-previa-${clave}`, eleccion === "remoto" ? texto : data.contenido);
    if (eleccion === "local") {
      await subirCopiaRespaldo(servicio, clave, texto, huella, data.version);
      return true;
    }
  }
  if (localStorage.getItem(local) !== texto) throw new Error("Los datos cambiaron durante la recuperación.");
  localStorage.setItem(local, data.contenido);
  anotarVersionRespaldo(clave, data.version, huellaRemota);
  recargar();
  return true;
}

async function respaldarArchivosEjercicios(servicio) {
  let respaldados;
  try {
    respaldados = new Set(JSON.parse(localStorage.getItem(claveArchivosRespaldados) ?? "[]"));
  } catch {
    respaldados = new Set();
  }
  const enRutinas = leerClientes().flatMap(rutinasDeCliente)
    .flatMap((rutina) => Object.values(rutina.rutinaSemanal ?? {})).filter(Array.isArray).flat();
  const ids = new Set([...leerEjercicios(), ...enRutinas].map((ejercicio) => ejercicio.archivo?.id).filter(Boolean));
  let pendientes = 0;
  for (const id of ids) {
    if (respaldados.has(id)) continue;
    const archivo = await operarArchivoEjercicio("readonly", (almacen) => almacen.get(id));
    if (!archivo) continue;
    const { error } = await servicio.storage.from(carpetaRutinasPrivadas)
      .upload(rutaArchivoCatalogo(id), archivo, { contentType: archivo.type, upsert: true });
    if (error) {
      pendientes += 1;
      continue;
    }
    respaldados.add(id);
    localStorage.setItem(claveArchivosRespaldados, JSON.stringify([...respaldados]));
  }
  return pendientes;
}

// Los videos pueden tardar: se suben aparte para no detener el panel.
async function completarArchivosRespaldo(servicio) {
  if (subiendoArchivosRespaldo) return;
  subiendoArchivosRespaldo = true;
  const mensaje = estadoRespaldo.textContent;
  let aviso = "";
  try {
    const pendientes = await respaldarArchivosEjercicios(servicio);
    if (pendientes) aviso = `Fotos o videos sin respaldar: ${pendientes}.`;
  } catch {
    aviso = "No se pudieron revisar las fotos y videos.";
  } finally {
    subiendoArchivosRespaldo = false;
  }
  if (aviso && estadoRespaldo.textContent === mensaje) estadoRespaldo.textContent = `${mensaje} ${aviso}`;
}

async function ejecutarRespaldo(preguntar) {
  const servicio = administradorRutinas;
  if (!servicio) return false;
  botonRespaldo.disabled = true;
  estadoRespaldo.textContent = "Respaldando…";
  try {
    const { data, error } = await servicio.from("respaldo_panel").select("clave,version");
    if (error) throw error;
    const versiones = new Map(data.map(({ clave, version }) => [clave, version]));
    let completo = true;
    for (const clave of Object.keys(datosRespaldo)) {
      if (!await sincronizarDatoRespaldo(servicio, clave, versiones.get(clave), preguntar)) completo = false;
    }
    respaldoEnPausa = !completo;
    if (!completo) {
      estadoRespaldo.textContent = "Respaldo en pausa: hay dos versiones de tus datos. Pulsa Respaldar ahora para elegir una.";
      return false;
    }
    const hora = new Intl.DateTimeFormat("es-CL", { timeStyle: "short", hourCycle: "h23" }).format(new Date());
    estadoRespaldo.textContent = `Datos respaldados a las ${hora}.`;
    completarArchivosRespaldo(servicio);
    return true;
  } catch (error) {
    // Sin la tabla, el panel sigue trabajando solo con los datos de este navegador.
    const sinHabilitar = ["PGRST205", "42P01"].includes(error?.code);
    estadoRespaldo.textContent = sinHabilitar
      ? "El respaldo no está habilitado en Supabase. Tus datos están solo en este navegador."
      : "No se pudo respaldar. Tus cambios siguen en este navegador. Pulsa Respaldar ahora para reintentar.";
    return sinHabilitar;
  } finally {
    botonRespaldo.disabled = false;
  }
}

// El bloqueo evita que dos pestañas respalden a la vez.
function respaldarPanel(preguntar = false) {
  clearTimeout(temporizadorRespaldo);
  const tarea = () => ejecutarRespaldo(preguntar);
  return navigator.locks ? navigator.locks.request("marianitas_fitness.respaldo", tarea) : tarea();
}

window.addEventListener("marianitas:datos-guardados", () => {
  clearTimeout(temporizadorRespaldo);
  if (!administradorRutinas) return;
  temporizadorRespaldo = setTimeout(() => respaldarPanel(!respaldoEnPausa), 1500);
});
window.addEventListener("online", () => respaldarPanel());
window.addEventListener("focus", () => {
  if (!respaldoEnPausa && !botonRespaldo.disabled && !document.querySelector("dialog[open]")) respaldarPanel();
});
botonRespaldo.addEventListener("click", () => respaldarPanel(true));
