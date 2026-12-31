const dialogoAdminRutinas = document.querySelector("#acceso-admin-rutinas");
const formularioAdminRutinas = document.querySelector("#formulario-acceso-admin-rutinas");
const estadoAdminRutinas = document.querySelector("#estado-acceso-admin-rutinas");
const botonConexionRutinas = document.querySelector("#conectar-rutinas");
let administradorRutinas;
let alConectarRutinas;

function abrirAccesoAdminRutinas(continuar) {
  alConectarRutinas = continuar;
  formularioAdminRutinas.elements.contrasena.value = "";
  estadoAdminRutinas.textContent = "";
  dialogoAdminRutinas.showModal();
}

botonConexionRutinas.addEventListener("click", () => abrirAccesoAdminRutinas());
document.querySelector("#cerrar-acceso-admin-rutinas").addEventListener("click", () => dialogoAdminRutinas.close());
formularioAdminRutinas.addEventListener("submit", async (evento) => {
  evento.preventDefault();
  const enviar = formularioAdminRutinas.querySelector('button[type="submit"]');
  enviar.disabled = true;
  estadoAdminRutinas.textContent = "Comprobando acceso…";
  const correo = formularioAdminRutinas.elements.correo.value.trim();
  const password = formularioAdminRutinas.elements.contrasena.value;
  formularioAdminRutinas.elements.contrasena.value = "";
  try {
    const servicio = await obtenerSupabaseRutinas("administrador");
    const ingreso = await servicio.auth.signInWithPassword({ email: correo, password });
    if (ingreso.error) throw new Error("No se pudo iniciar sesión con ese correo y contraseña.");
    const rol = await servicio.rpc("es_admin_marianitas");
    if (rol.error || !rol.data) {
      await servicio.auth.signOut({ scope: "local" });
      throw new Error("Falta configurar el rol de administrador en Supabase.");
    }
    administradorRutinas = servicio;
    botonConexionRutinas.textContent = "Almacenamiento conectado";
    dialogoAdminRutinas.close();
    const continuar = alConectarRutinas;
    alConectarRutinas = undefined;
    if (continuar) await continuar();
  } catch (error) {
    estadoAdminRutinas.textContent = error.message;
  } finally {
    enviar.disabled = false;
  }
});

async function publicarSemanaRutina(cliente) {
  const servicio = administradorRutinas ?? await obtenerSupabaseRutinas("administrador");
  const rol = await servicio.rpc("es_admin_marianitas");
  if (rol.error || !rol.data) throw new Error("Conecta el almacenamiento con tu cuenta de administrador.");
  administradorRutinas = servicio;
  const semana = {};
  const archivosPublicados = new Map();
  for (const [dia, ejercicios] of Object.entries(cliente.rutinaSemanal)) {
    semana[dia] = [];
    for (const ejercicio of ejercicios) {
      const { archivo, idSeguimiento, nombre, equipo, series, repeticiones, tiempoMinutos, tiempoSegundos, peso, descansoMinutos, descansoSegundos, notas, indicacion } = ejercicio;
      const publicado = { idSeguimiento, nombre, equipo, series, repeticiones, tiempoMinutos, tiempoSegundos, peso, descansoMinutos, descansoSegundos, notas, indicacion };
      const material = enlaceMaterial(ejercicio.material);
      if (material) publicado.material = material;
      if (archivo?.id) {
        if (!/^[a-f0-9-]{36}$/i.test(archivo.id)) throw new Error("Un ejercicio tiene un archivo con identificador inválido.");
        if (!archivosPublicados.has(archivo.id)) {
          const blob = await leerArchivoEjercicio(archivo.id);
          if (!blob || !/^(image|video)\//.test(blob.type)) throw new Error(`El archivo de «${nombre}» no está disponible en este navegador.`);
          const ruta = `${cliente.idRutina}/${archivo.id}`;
          const subida = await servicio.storage.from(carpetaRutinasPrivadas).upload(ruta, blob, {
            contentType: blob.type, upsert: true,
          });
          if (subida.error) throw new Error(`No se pudo subir el archivo de «${nombre}».`);
          archivosPublicados.set(archivo.id, { ruta, tipo: blob.type });
        }
        publicado.archivo = archivosPublicados.get(archivo.id);
      }
      semana[dia].push(publicado);
    }
  }
  const { data, error } = await servicio.from("rutinas_publicadas").upsert({
    origen: cliente.idRutina,
    correo: cliente.correo,
    nombre: [cliente.nombres, cliente.paterno, cliente.materno].filter(Boolean).join(" "),
    semana: { ...semana, _plan: { titulo: cliente.titulo, semanas: cliente.semanas, inicio: cliente.inicio, titulosDias: cliente.titulosDias ?? {} } },
    actualizado: new Date().toISOString(),
  }, { onConflict: "origen" }).select("numero").single();
  if (error || !data?.numero) throw new Error("No se pudo publicar la rutina. Revisa las tablas y permisos de Supabase.");
  return data.numero;
}

async function retirarSemanaRutina(rutinas) {
  const servicio = administradorRutinas ?? await obtenerSupabaseRutinas("administrador");
  const rol = await servicio.rpc("es_admin_marianitas");
  if (rol.error || !rol.data) throw new Error("Conecta el almacenamiento antes de retirar la rutina publicada.");
  const { error } = await servicio.from("rutinas_publicadas").delete().in("origen", rutinas.map((rutina) => rutina.idRutina));
  if (error) throw new Error("No se pudo retirar la rutina publicada.");
}

async function cambiarAccesoRutina(rutinas, correo) {
  const servicio = administradorRutinas ?? await obtenerSupabaseRutinas("administrador");
  const { data, error } = await servicio.from("rutinas_publicadas")
    .update({ correo }).in("origen", rutinas.map((rutina) => rutina.idRutina)).select("numero");
  if (error || data?.length !== rutinas.length) throw new Error("Conecta el almacenamiento como administrador para cambiar el correo de las rutinas publicadas.");
}
