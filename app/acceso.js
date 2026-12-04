const parametrosAcceso = new URLSearchParams(location.search);
const modoAdmin = parametrosAcceso.has("admin");
const modoRegistro = !modoAdmin && parametrosAcceso.has("crear");
const numeroRutinaAcceso = parametrosAcceso.get("rutina") ?? "";
const destinoCliente = /^[1-9][0-9]{0,9}$/.test(numeroRutinaAcceso)
  ? "rutina-cliente.html?numero=" + numeroRutinaAcceso
  : "mis-rutinas.html";
const formularioAcceso = document.querySelector("#formulario-acceso");
const formularioConfirmacion = document.querySelector("#formulario-confirmacion");
const estadoAcceso = document.querySelector("#estado-acceso");
const botonAcceso = formularioAcceso.querySelector("button");
const rolAcceso = modoAdmin ? "administrador" : "cliente";
const reenviarConfirmacion = document.querySelector("#reenviar-confirmacion");
const claveCorreoSolicitud = "marianitas_fitness.correo-solicitud";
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

if (modoAdmin) {
  document.querySelector("#titulo-acceso").textContent = "Ingreso admin";
  document.querySelector("#ayuda-acceso").textContent = "Acceso a la administración de Marianitas Fitness.";
  const volver = document.querySelector("#acceso-alterno");
  volver.href = "acceso.html";
  volver.textContent = "Volver al ingreso de clientes";
  document.querySelector("#acceso-admin").hidden = true;
} else if (modoRegistro) {
  document.querySelector("#titulo-acceso").textContent = "Activar mi cuenta";
  document.querySelector("#ayuda-acceso").textContent = "Elige una contraseña de al menos 6 caracteres con un símbolo como !, @ o #.";
  formularioAcceso.elements.correo.readOnly = true;
  formularioAcceso.elements.clave.autocomplete = "new-password";
  formularioAcceso.elements.clave.minLength = 6;
  botonAcceso.textContent = "Activar mi cuenta";
  const volver = document.querySelector("#acceso-alterno");
  volver.href = "acceso.html";
  volver.textContent = "Ya tengo cuenta";
  if (!correoSolicitud) {
    formularioAcceso.hidden = true;
    location.replace("solicitud.html");
  }
}

formularioAcceso.addEventListener("submit", async (evento) => {
  evento.preventDefault();
  const password = formularioAcceso.elements.clave.value;
  if (modoRegistro && !contrasenaClienteValida(password)) {
    estadoAcceso.textContent = "La contraseña debe tener al menos 6 caracteres y un símbolo como !, @ o #.";
    formularioAcceso.elements.clave.focus();
    return;
  }
  botonAcceso.disabled = true;
  estadoAcceso.textContent = "Comprobando acceso…";
  const email = formularioAcceso.elements.correo.value.trim().toLowerCase();
  formularioAcceso.elements.clave.value = "";
  try {
    const servicio = await obtenerSupabaseRutinas(rolAcceso);
    if (modoRegistro) {
      if (!correoSolicitud || email !== correoSolicitud) throw new Error("Vuelve a la solicitud para activar la cuenta con tu correo registrado.");
      let ficha;
      try {
        const perfil = JSON.parse(sessionStorage.getItem("marianitas_fitness.perfil-solicitud") ?? "null");
        ficha = perfil?.correo === email ? perfil : leerClientes().reverse().find((cliente) =>
          (cliente.correo ?? cliente.solicitud?.correo)?.trim().toLowerCase() === email
        );
      } catch {
        // La cuenta se puede registrar aunque el navegador ya no tenga la ficha de solicitud.
      }
      const resultado = await servicio.auth.signUp({
        email, password,
        options: { data: { telefono: ficha?.telefono, nacimiento: ficha?.nacimiento } },
      });
      if (resultado.error) {
        throw new Error(mensajeEnvioConfirmacion(resultado.error, "No se pudo crear la cuenta o enviar el código. Si ya creaste tu contraseña, intenta iniciar sesión."));
      }
      if (resultado.data.session) {
        await servicio.auth.signOut({ scope: "local" });
        throw new Error("El registro requiere que esté activada la confirmación de correo en Supabase.");
      }
      solicitarConfirmacion(email, "Revisa tu correo para confirmar tu cuenta. Si ya la confirmaste, elige Ya tengo cuenta.");
      return;
    }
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
    const resultado = await servicio.auth.resend({ type: "signup", email: correoPorConfirmar });
    if (resultado.error) throw resultado.error;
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
    try {
      sessionStorage.removeItem(claveCorreoSolicitud);
      sessionStorage.removeItem("marianitas_fitness.perfil-solicitud");
    } catch {
      // La sesión confirmada puede continuar aunque no se pueda limpiar el correo local.
    }
    location.assign(destinoCliente);
  } catch (error) {
    estadoAcceso.textContent = error.message;
  } finally {
    boton.disabled = false;
  }
});
