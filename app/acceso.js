const parametrosAcceso = new URLSearchParams(location.search);
const modoAdmin = parametrosAcceso.has("admin");
const modoRegistro = !modoAdmin && parametrosAcceso.has("crear");
const numeroRutinaAcceso = parametrosAcceso.get("rutina") ?? "";
const destinoCliente = /^[1-9][0-9]{0,9}$/.test(numeroRutinaAcceso)
  ? "rutina-cliente.html?numero=" + numeroRutinaAcceso
  : "mis-rutinas.html";
const formularioAcceso = document.querySelector("#formulario-acceso");
const formularioConfirmacion = document.querySelector("#formulario-confirmacion");
const formularioPrimeraClave = document.querySelector("#formulario-primera-clave");
const estadoAcceso = document.querySelector("#estado-acceso");
const botonAcceso = formularioAcceso.querySelector("button");
const rolAcceso = modoAdmin ? "administrador" : "cliente";
const reenviarConfirmacion = document.querySelector("#reenviar-confirmacion");
const claveCorreoSolicitud = "marianitas_fitness.correo-solicitud";
const claveCodigoSolicitud = "marianitas_fitness.codigo-solicitud";
const clavePrimeraClave = "marianitas_fitness.primera-clave";
let correoPorConfirmar;
let correoSolicitud = "";

if (!modoAdmin) {
  try {
    correoSolicitud = sessionStorage.getItem(claveCorreoSolicitud) ?? "";
    formularioAcceso.elements.correo.value = correoSolicitud;
  } catch {
    // El acceso sigue disponible si el navegador restringe el almacenamiento.
  }
}

function solicitarConfirmacion(email, mensaje) {
  correoPorConfirmar = email;
  formularioAcceso.hidden = true;
  formularioConfirmacion.hidden = false;
  estadoAcceso.textContent = mensaje;
  formularioConfirmacion.elements.codigo.focus();
}

function mensajeEnvioConfirmacion(error, mensajeAlternativo) {
  if (error.code === "email_address_not_authorized") {
    return "El envío de códigos a este correo aún no está habilitado. Contacta a Marianitas Fitness.";
  }
  if (error.code === "over_email_send_rate_limit" || error.status === 429) {
    return "Se alcanzó el límite de envíos. Espera antes de solicitar otro código.";
  }
  return mensajeAlternativo;
}

function mostrarPrimeraClave() {
  formularioConfirmacion.hidden = true;
  formularioPrimeraClave.hidden = false;
  document.querySelector("#titulo-acceso").textContent = "Crea tu contraseña";
  document.querySelector("#ayuda-acceso").textContent = "Usa al menos 6 caracteres y un símbolo para tus próximos ingresos.";
  estadoAcceso.textContent = "";
  formularioPrimeraClave.elements.clave.focus();
}

function entrarComoCliente() {
  try {
    for (const clave of [claveCorreoSolicitud, claveCodigoSolicitud, clavePrimeraClave, "marianitas_fitness.perfil-solicitud"]) {
      sessionStorage.removeItem(clave);
    }
  } catch {
    // La sesión confirmada puede continuar aunque no se pueda limpiar el almacenamiento.
  }
  location.assign(destinoCliente);
}

if (modoAdmin) {
  document.querySelector("#titulo-acceso").textContent = "Ingreso Administrador";
  document.querySelector("#ayuda-acceso").textContent = "Acceso a la administración de Marianitas Fitness.";
  const volver = document.querySelector("#acceso-alterno");
  volver.href = "acceso.html";
  volver.textContent = "Volver al ingreso de clientes";
  document.querySelector("#acceso-admin").hidden = true;
} else if (modoRegistro) {
  document.querySelector("#titulo-acceso").textContent = "Primer ingreso";
  document.querySelector("#ayuda-acceso").textContent = "Ingresa el código de un solo uso y luego elige tu contraseña.";
  formularioConfirmacion.querySelector('button[type="submit"]').textContent = "Validar código";
  const volver = document.querySelector("#acceso-alterno");
  volver.href = "acceso.html";
  volver.textContent = "Ya tengo cuenta";
  if (correoSolicitud) {
    const enviado = sessionStorage.getItem(claveCodigoSolicitud) === correoSolicitud;
    solicitarConfirmacion(correoSolicitud, enviado
      ? `Revisa el código enviado a ${correoSolicitud}.`
      : "Pulsa Enviar código para continuar.");
    if (!enviado) reenviarConfirmacion.textContent = "Enviar código";
    if (sessionStorage.getItem(clavePrimeraClave) === correoSolicitud) {
      obtenerSupabaseRutinas("cliente").then((servicio) => servicio.auth.getSession()).then(({ data }) => {
        if (data.session?.user.email === correoSolicitud) mostrarPrimeraClave();
      }).catch(() => {});
    }
  } else {
    location.replace("acceso.html");
  }
}

formularioAcceso.addEventListener("submit", async (evento) => {
  evento.preventDefault();
  if (modoRegistro) return;
  const password = formularioAcceso.elements.clave.value;
  botonAcceso.disabled = true;
  estadoAcceso.textContent = "Comprobando acceso…";
  const email = formularioAcceso.elements.correo.value.trim().toLowerCase();
  formularioAcceso.elements.clave.value = "";
  try {
    const servicio = await obtenerSupabaseRutinas(rolAcceso);
    const resultado = await servicio.auth.signInWithPassword({ email, password });
    if (!modoAdmin && resultado.error?.code === "email_not_confirmed") {
      solicitarConfirmacion(email, "Tu correo está pendiente de confirmación. Ingresa tu código o pide uno nuevo.");
      return;
    }
    if (resultado.error) throw new Error("No se pudo iniciar sesión. Revisa tu correo, contraseña y confirmación de correo.");
    if (modoAdmin) {
      const permiso = await servicio.rpc("es_admin_marianitas");
      if (permiso.error || permiso.data !== true) {
        await servicio.auth.signOut({ scope: "local" });
        throw new Error("Esta cuenta no tiene acceso de administrador.");
      }
    }
    location.assign(modoAdmin ? "administracion.html" : destinoCliente);
  } catch (error) {
    estadoAcceso.textContent = error.message;
  } finally {
    botonAcceso.disabled = false;
  }
});

reenviarConfirmacion.addEventListener("click", async () => {
  if (!correoPorConfirmar) return;
  reenviarConfirmacion.disabled = true;
  try {
    const servicio = await obtenerSupabaseRutinas("cliente");
    if (modoRegistro && sessionStorage.getItem(claveCodigoSolicitud) !== correoPorConfirmar) {
      const perfil = JSON.parse(sessionStorage.getItem("marianitas_fitness.perfil-solicitud") ?? "null");
      await enviarCodigoPrimerIngreso(servicio, correoPorConfirmar, perfil);
      sessionStorage.setItem(claveCodigoSolicitud, correoPorConfirmar);
      reenviarConfirmacion.textContent = "Reenviar código";
    } else {
      const resultado = await servicio.auth.resend({ type: "signup", email: correoPorConfirmar });
      if (resultado.error) throw resultado.error;
    }
    estadoAcceso.textContent = "Revisa tu bandeja de entrada y la carpeta de correo no deseado.";
  } catch (error) {
    estadoAcceso.textContent = mensajeEnvioConfirmacion(error, "No se pudo solicitar otro código. Inténtalo más tarde.");
  } finally {
    reenviarConfirmacion.disabled = false;
  }
});

formularioConfirmacion.addEventListener("submit", async (evento) => {
  evento.preventDefault();
  if (!correoPorConfirmar) return;
  const boton = formularioConfirmacion.querySelector("button");
  boton.disabled = true;
  try {
    const servicio = await obtenerSupabaseRutinas("cliente");
    const resultado = await servicio.auth.verifyOtp({
      email: correoPorConfirmar, token: formularioConfirmacion.elements.codigo.value, type: "email",
    });
    if (resultado.error || !resultado.data.session) throw new Error("No se pudo confirmar el código. Revísalo e inténtalo de nuevo.");
    if (modoRegistro) {
      sessionStorage.setItem(clavePrimeraClave, correoPorConfirmar);
      mostrarPrimeraClave();
    } else {
      entrarComoCliente();
    }
  } catch (error) {
    estadoAcceso.textContent = error.message;
  } finally {
    boton.disabled = false;
  }
});

formularioPrimeraClave.addEventListener("submit", async (evento) => {
  evento.preventDefault();
  if (!modoRegistro || formularioPrimeraClave.hidden) return;
  const entrada = formularioPrimeraClave.elements.clave;
  if (!contrasenaClienteValida(entrada.value)) {
    estadoAcceso.textContent = "Usa al menos 6 caracteres y un símbolo como !, @ o #.";
    entrada.focus();
    return;
  }
  const boton = formularioPrimeraClave.querySelector("button");
  if (boton.disabled) return;
  boton.disabled = true;
  try {
    const servicio = await obtenerSupabaseRutinas("cliente");
    const sesion = await servicio.auth.getSession();
    if (sesion.data.session?.user.email?.toLowerCase() !== correoSolicitud) {
      formularioPrimeraClave.hidden = true;
      solicitarConfirmacion(correoSolicitud, "Tu sesión venció. Solicita un código nuevo.");
      return;
    }
    const { error } = await servicio.auth.updateUser({ password: entrada.value });
    if (error) throw error;
    entrarComoCliente();
  } catch {
    estadoAcceso.textContent = "No se pudo guardar la contraseña. Inténtalo nuevamente.";
  } finally {
    boton.disabled = false;
  }
});
