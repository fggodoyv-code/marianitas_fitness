const fechaEntrenamiento = document.querySelector("#fecha-registro-entrenamiento");
const estadoEntrenamiento = document.querySelector("#estado-registro-entrenamiento");
const dialogoBorradoSerie = document.querySelector("#confirmar-borrado-serie");

async function confirmarBorradoSerie(detalle) {
  if (dialogoBorradoSerie.open) return false;
  document.querySelector("#detalle-borrado-serie").textContent = detalle;
  dialogoBorradoSerie.returnValue = "";
  const cierre = new Promise((resolver) => {
    dialogoBorradoSerie.addEventListener("close", resolver, { once: true });
  });
  dialogoBorradoSerie.showModal();
  await cierre;
  return dialogoBorradoSerie.returnValue === "borrar";
}

function fechaRecienteDeEntrenamiento(dia, hoy = fechaActualEnChile()) {
  const fecha = new Date(hoy);
  const indiceHoy = (fecha.getUTCDay() + 6) % 7;
  const indiceDia = diasDeportista.findIndex(([clave]) => clave === dia);
  fecha.setUTCDate(fecha.getUTCDate() - (indiceHoy - indiceDia + 7) % 7);
  return fecha.toISOString().slice(0, 10);
}

function textoSerieRegistrada(registro, posicion) {
  const detalle = `${registro.segundos ? textoSegundos(registro.segundos) : `${registro.repeticiones} rep`} · ${registro.peso_kg} kg`;
  return registro.numero_serie === 0
    ? `Registro anterior: ${registro.series} series × ${detalle}`
    : `Serie ${posicion}: ${detalle}`;
}

function formularioRegistroEjercicio(contexto, fecha, clave, registros = [], ejercicio) {
  const medida = segundosPorSerie(ejercicio) ? "segundos" : "repeticiones";
  const formulario = document.createElement("form");
  formulario.method = "post";
  formulario.className = "formulario-gestion registro-ejercicio";
  const campos = document.createElement("fieldset");
  campos.className = "selector-zonas";
  campos.append(textoRutina("legend", "Registra tu entrenamiento"));
  const grupos = document.createElement("div");
  grupos.className = "campos-cliente";
  for (const [nombre, titulo, minimo, paso, maximo] of [
    medida === "segundos" ? ["segundos", "Tiempo (segundos)", "1", "1", "86400"] : ["repeticiones", "Repeticiones", "1", "1", "2147483647"],
    ["peso_kg", "Peso (kg)", "0", "0.01", "999999.99"],
  ]) {
    const etiqueta = textoRutina("label", titulo);
    const entrada = document.createElement("input");
    entrada.name = nombre;
    entrada.type = "number";
    entrada.min = minimo;
    entrada.step = paso;
    entrada.max = maximo;
    entrada.required = true;
    etiqueta.append(entrada);
    grupos.append(etiqueta);
  }
  campos.append(grupos);
  const lista = document.createElement("ul");
  lista.className = "series-registradas";
  lista.setAttribute("aria-label", "Series guardadas");
  let siguienteSerie = (registros.at(-1)?.numero_serie ?? 0) + 1;
  const filasGuardadas = [];
  let serieEnEdicion;
  const guardar = textoRutina("button", "Guardar serie", "accion");
  guardar.type = "submit";
  const cancelar = textoRutina("button", "Cancelar edición", "sesion");
  cancelar.type = "button";
  cancelar.hidden = true;
  const estado = textoRutina("p", "");
  estado.setAttribute("role", "status");
  formulario.append(lista, campos, guardar, cancelar, estado);

  function limpiarEdicion() {
    serieEnEdicion = null;
    formulario.reset();
    guardar.textContent = "Guardar serie";
    cancelar.hidden = true;
  }

  cancelar.addEventListener("click", () => {
    limpiarEdicion();
    estado.textContent = "";
  });

  function seleccionarSerie(operacion, numero) {
    return operacion.eq("usuario", contexto.usuario).eq("rutina", contexto.numero)
      .eq("fecha", fecha).eq("ejercicio", clave).eq("numero_serie", numero)
      .select("numero_serie").single();
  }

  function agregarFila(registro) {
    const fila = document.createElement("li");
    const detalle = textoRutina("span", "");
    const serie = { registro, detalle };
    filasGuardadas.push(serie);
    const editar = textoRutina("button", "Editar", "sesion");
    const borrar = textoRutina("button", "Borrar", "sesion");
    editar.type = borrar.type = "button";
    editar.addEventListener("click", () => {
      if (guardar.disabled) return;
      serieEnEdicion = serie;
      formulario.elements[medida].value = registro[medida] ?? "";
      formulario.elements.peso_kg.value = registro.peso_kg;
      guardar.textContent = "Guardar cambios";
      cancelar.hidden = false;
      estado.textContent = `Editando ${detalle.textContent}.`;
      formulario.elements[medida].focus();
    });
    borrar.addEventListener("click", async () => {
      if (guardar.disabled || !(await confirmarBorradoSerie(detalle.textContent))) return;
      campos.disabled = guardar.disabled = cancelar.disabled = true;
      estado.textContent = "Borrando…";
      try {
        const tabla = contexto.servicio.from("registros_entrenamiento");
        const resultado = await seleccionarSerie(tabla.delete(), registro.numero_serie);
        if (resultado.error) throw resultado.error;
        fila.remove();
        filasGuardadas.splice(filasGuardadas.indexOf(serie), 1);
        actualizarNumeracion();
        if (serieEnEdicion?.registro === registro) limpiarEdicion();
        estado.textContent = "Registro borrado.";
      } catch (error) {
        estado.textContent = error?.code === "42501"
          ? "El borrado de series todavía no está habilitado en Supabase."
          : "No se pudo borrar el registro. Vuelve a intentarlo.";
      } finally {
        campos.disabled = guardar.disabled = cancelar.disabled = false;
      }
    });
    fila.append(detalle, editar, borrar);
    lista.append(fila);
  }

  function actualizarNumeracion() {
    let posicion = 0;
    for (const { registro, detalle } of filasGuardadas) {
      if (registro.numero_serie > 0) posicion += 1;
      detalle.textContent = textoSerieRegistrada(registro, posicion);
    }
    return posicion;
  }

  registros.forEach(agregarFila);
  actualizarNumeracion();
  formulario.addEventListener("submit", async (evento) => {
    evento.preventDefault();
    if (guardar.disabled || !formulario.reportValidity()) return;
    const { peso_kg } = formulario.elements;
    const valores = {
      repeticiones: null, segundos: null, [medida]: formulario.elements[medida].valueAsNumber, peso_kg: peso_kg.valueAsNumber,
    };
    const registro = {
      usuario: contexto.usuario, rutina: contexto.numero, fecha, ejercicio: clave,
      numero_serie: siguienteSerie, series: 1, ...valores,
      carga_indicada: nivelesCargaRutina.includes(ejercicio.peso) ? ejercicio.peso : null,
    };
    campos.disabled = guardar.disabled = cancelar.disabled = true;
    estado.textContent = "Guardando…";
    try {
      const tabla = contexto.servicio.from("registros_entrenamiento");
      const resultado = serieEnEdicion
        ? await seleccionarSerie(tabla.update(valores), serieEnEdicion.registro.numero_serie)
        : await tabla.insert(registro);
      if (resultado.error) throw resultado.error;
      if (serieEnEdicion) {
        Object.assign(serieEnEdicion.registro, valores);
        actualizarNumeracion();
        estado.textContent = "Registro actualizado.";
      } else {
        agregarFila(registro);
        siguienteSerie += 1;
        estado.textContent = `Serie ${actualizarNumeracion()} guardada.`;
      }
      limpiarEdicion();
    } catch (error) {
      estado.textContent = error?.code === "23505"
        ? "Ya se guardó una serie con este número. Recarga la rutina antes de agregar otra."
        : "No se pudo guardar la serie. Vuelve a intentarlo.";
    } finally {
      campos.disabled = guardar.disabled = cancelar.disabled = false;
    }
  });
  return formulario;
}

async function cargarRegistroDelDia(contexto, dia, ejercicios, tarjetas, fecha) {
  fechaEntrenamiento.value = fecha;
  fechaEntrenamiento.max = fechaActualEnChile().toISOString().slice(0, 10);
  estadoEntrenamiento.textContent = ejercicios.length ? "Cargando registros…" : "";
  if (!ejercicios.length) return;
  const claves = clavesEjerciciosRutina(dia, ejercicios);
  try {
    const resultado = await contexto.servicio.from("registros_entrenamiento")
      .select("ejercicio,numero_serie,series,repeticiones,segundos,peso_kg").eq("rutina", contexto.numero).eq("fecha", fecha)
      .order("numero_serie");
    if (!tarjetas[0].isConnected) return;
    if (resultado.error) throw resultado.error;
    const registros = new Map();
    for (const registro of resultado.data) {
      if (!registros.has(registro.ejercicio)) registros.set(registro.ejercicio, []);
      registros.get(registro.ejercicio).push(registro);
    }
    tarjetas.forEach((tarjeta, indice) => {
      tarjeta.append(formularioRegistroEjercicio(contexto, fecha, claves[indice], registros.get(claves[indice]), ejercicios[indice]));
    });
    estadoEntrenamiento.textContent = "";
  } catch (error) {
    if (!tarjetas[0].isConnected) return;
    estadoEntrenamiento.textContent = ["PGRST205", "42P01", "42703"].includes(error?.code)
      ? "El registro por serie todavía no está habilitado."
      : "No se pudieron cargar los registros de esta fecha.";
  }
}
