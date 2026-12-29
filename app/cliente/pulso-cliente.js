const seccionPulso = document.querySelector("#pulso-cliente");
const formularioPulso = document.querySelector("#formulario-pulso");
const datosPulsoNuevo = document.querySelector("#datos-pulso-nuevo");
const estadoPulso = document.querySelector("#estado-pulso");
const listaPulso = document.querySelector("#lista-pulso");
const horaPulso = new Intl.DateTimeFormat("es-CL", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "America/Santiago" });
let contextoPulso;
let actividadReloj;
let lecturaReloj = 0;

async function cargarPulsoCliente(servicio, usuario) {
  try {
    const [sesiones, pulsos] = await Promise.all([
      servicio.from("sesiones_entrenamiento").select("id,fecha,inicio,duracion_min,esfuerzo").eq("usuario", usuario.id).order("inicio", { ascending: false }).limit(30),
      servicio.from("pulso_sesiones").select("sesion,inicio,duracion_s,pulso_medio,pulso_max,pulso_referencia,zonas").eq("usuario", usuario.id),
    ]);
    if (sesiones.error || pulsos.error) throw sesiones.error ?? pulsos.error;
    contextoPulso = { servicio, usuario, sesiones: sesiones.data, pulsos: new Map(pulsos.data.map((pulso) => [pulso.sesion, pulso])) };
    seccionPulso.hidden = !sesiones.data.length;
    pintarSesionesPulso();
  } catch {
    // El pulso es un extra: si no está disponible, el resto del progreso sigue igual.
    seccionPulso.hidden = true;
  }
}

function pintarSesionesPulso() {
  const { servicio, sesiones, pulsos } = contextoPulso;
  listaPulso.replaceChildren(...sesiones.filter(({ id }) => pulsos.has(id)).slice(0, 10).map((sesion) => {
    const fila = document.createElement("li");
    const quitar = document.createElement("button");
    quitar.type = "button";
    quitar.className = "enlace-ficha";
    quitar.textContent = "Quitar pulso";
    quitar.addEventListener("click", () => quitarPulso(sesion, quitar));
    fila.append(textoProgreso("strong", horaPulso.format(new Date(sesion.inicio))),
      textoProgreso("span", `Esfuerzo ${sesion.esfuerzo} de 10, ${sesion.duracion_min} min`),
      detallePulsoSesion(servicio, sesion, pulsos.get(sesion.id)), quitar);
    return fila;
  }));
}

async function quitarPulso(sesion, boton) {
  if (!window.confirm("¿Quitar el pulso de este entrenamiento? Tus series y tu esfuerzo se conservan.")) return;
  boton.disabled = true;
  const { error } = await contextoPulso.servicio.from("pulso_sesiones").delete().eq("sesion", sesion.id);
  if (error) {
    boton.disabled = false;
    estadoPulso.textContent = "No se pudo quitar el pulso. Vuelve a intentarlo.";
    return;
  }
  contextoPulso.pulsos.delete(sesion.id);
  pintarSesionesPulso();
  estadoPulso.textContent = "Pulso eliminado.";
}

// Segundos en que coinciden la actividad del reloj y el entrenamiento de la página.
function coincidenciaPulso(sesion, actividad) {
  const desde = Date.parse(sesion.inicio) / 1000;
  return Math.min(desde + sesion.duracion_min * 60, actividad.inicio + actividad.duracion) - Math.max(desde, actividad.inicio);
}

function pulsoMaximoSugerido() {
  const { pulso_maximo: propio, nacimiento } = contextoPulso.usuario.user_metadata ?? {};
  if (propio) return propio;
  if (!interpretarFechaRutina(nacimiento)) return "";
  const hoy = fechaActual();
  const edad = Number(hoy.slice(0, 4)) - Number(nacimiento.slice(0, 4)) - Number(hoy.slice(5) < nacimiento.slice(5));
  return edad >= 10 && edad <= 100 ? pulsoMaximoPorEdad(edad) : "";
}

formularioPulso.elements.archivo.addEventListener("change", async () => {
  const [archivo] = formularioPulso.elements.archivo.files;
  const turno = ++lecturaReloj;
  actividadReloj = undefined;
  datosPulsoNuevo.hidden = true;
  if (!archivo) return;
  estadoPulso.textContent = "Leyendo archivo…";
  try {
    const actividad = await leerActividadReloj(archivo);
    if (turno !== lecturaReloj) return;
    const opciones = contextoPulso.sesiones.map((sesion) => ({ sesion, coincide: coincidenciaPulso(sesion, actividad) }))
      .filter(({ coincide }) => coincide > 0).sort((a, b) => b.coincide - a.coincide);
    if (!opciones.length) {
      estadoPulso.textContent = `La actividad del reloj es del ${horaPulso.format(new Date(actividad.inicio * 1000))} y no coincide con ningún entrenamiento hecho con Comenzar rutina.`;
      return;
    }
    actividadReloj = actividad;
    document.querySelector("#resumen-archivo-pulso").textContent =
      `Actividad del ${horaPulso.format(new Date(actividad.inicio * 1000))}, ${Math.round(actividad.duracion / 60)} min. Pulso medio ${actividad.pulsoMedio}, máximo ${actividad.pulsoMax}.`;
    formularioPulso.elements.sesion.replaceChildren(...opciones.map(({ sesion }) =>
      new Option(`${horaPulso.format(new Date(sesion.inicio))}, ${sesion.duracion_min} min${contextoPulso.pulsos.has(sesion.id) ? " (reemplaza el pulso guardado)" : ""}`, sesion.id)));
    formularioPulso.elements.maximo.value = pulsoMaximoSugerido();
    datosPulsoNuevo.hidden = false;
    estadoPulso.textContent = "";
  } catch (error) {
    if (turno === lecturaReloj) estadoPulso.textContent = error.message || "No se pudo leer el archivo del reloj.";
  }
});

formularioPulso.addEventListener("submit", async (evento) => {
  evento.preventDefault();
  if (!actividadReloj) {
    estadoPulso.textContent = "Elige primero el archivo del reloj.";
    return;
  }
  const guardar = formularioPulso.querySelector('[type="submit"]');
  if (guardar.disabled) return;
  const referencia = formularioPulso.elements.maximo.valueAsNumber;
  if (actividadReloj.pulsoMax > referencia) {
    estadoPulso.textContent = `En esta actividad llegaste a ${actividadReloj.pulsoMax}. Tu pulso máximo debe ser igual o mayor, salvo que esa lectura sea un error del reloj. Corrige el número para continuar.`;
    formularioPulso.elements.maximo.focus();
    return;
  }
  guardar.disabled = true;
  estadoPulso.textContent = "Guardando pulso…";
  const { servicio, usuario, pulsos } = contextoPulso;
  const fila = {
    sesion: formularioPulso.elements.sesion.value, usuario: usuario.id, fuente: "archivo",
    inicio: new Date(actividadReloj.inicio * 1000).toISOString(), duracion_s: actividadReloj.duracion,
    pulso_medio: actividadReloj.pulsoMedio, pulso_max: actividadReloj.pulsoMax, pulso_referencia: referencia,
    zonas: segundosPorZona(actividadReloj.curva, referencia), curva: actividadReloj.curva, actualizado: new Date().toISOString(),
  };
  try {
    const { error } = await servicio.from("pulso_sesiones").upsert(fila, { onConflict: "sesion" });
    if (error) throw error;
    pulsos.set(fila.sesion, fila);
    if (usuario.user_metadata?.pulso_maximo !== referencia) {
      const { data } = await servicio.auth.updateUser({ data: { pulso_maximo: referencia } });
      if (data?.user) contextoPulso.usuario = data.user;
    }
    actividadReloj = undefined;
    formularioPulso.reset();
    datosPulsoNuevo.hidden = true;
    pintarSesionesPulso();
    estadoPulso.textContent = "Pulso guardado. Marianita también puede verlo.";
  } catch {
    estadoPulso.textContent = "No se pudo guardar el pulso. Vuelve a intentarlo.";
  } finally {
    guardar.disabled = false;
  }
});
